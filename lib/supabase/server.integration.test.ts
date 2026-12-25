import { DEFAULT_COOKIE_OPTIONS, type CookieOptions } from "@supabase/ssr";
import type { Session } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const cookieStore = vi.hoisted(() => ({
  getAll: vi.fn<() => { name: string; value: string }[]>(),
  set: vi.fn<(name: string, value: string, options: CookieOptions) => void>()
}));

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  cookies: async () => cookieStore
}));

import { createSupabaseServerClient } from "./server";

const supabaseUrl = "https://offline-project.example.invalid";
const publishableKey = "sb_publishable_offline_test";
const cookieName = "sb-offline-project-auth-token";
const cookieEncodingPrefix = "base64-";
const refreshUrl = `${supabaseUrl}/auth/v1/token?grant_type=refresh_token`;
const userUrl = `${supabaseUrl}/auth/v1/user`;
const now = new Date("2026-10-06T10:00:00Z");
const nowInSeconds = now.getTime() / 1000;
const user = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "offline-user@example.invalid",
  aud: "authenticated",
  app_metadata: {},
  user_metadata: {},
  created_at: "2026-10-01T10:00:00Z"
};
const refreshedSession = {
  access_token: "offline-refreshed-access-token",
  refresh_token: "offline-rotated-refresh-token",
  token_type: "bearer",
  expires_in: 3600,
  expires_at: nowInSeconds + 3600,
  user
} satisfies Session;
const expiredSession = {
  ...refreshedSession,
  access_token: "offline-expired-access-token",
  refresh_token: "offline-original-refresh-token",
  expires_at: nowInSeconds - 60
} satisfies Session;

function stubAuthFetch(refreshResponse: Response) {
  const requests: Request[] = [];

  vi.stubGlobal(
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      requests.push(request);

      if (request.method === "POST" && request.url === refreshUrl) {
        return refreshResponse.clone();
      }

      if (request.method === "GET" && request.url === userUrl) {
        return Response.json(user);
      }

      return Response.json(
        { message: "Unexpected offline request" },
        { status: 404 }
      );
    }
  );

  return requests;
}

describe("Supabase server client session refresh", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", supabaseUrl);
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", publishableKey);
    vi.spyOn(console, "info").mockImplementation(() => {});
    cookieStore.getAll.mockReturnValue([
      {
        name: cookieName,
        value:
          cookieEncodingPrefix +
          Buffer.from(JSON.stringify(expiredSession)).toString("base64url")
      }
    ]);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("refreshes the expired session and forwards the rotated cookie", async () => {
    const requests = stubAuthFetch(Response.json(refreshedSession));
    const client = await createSupabaseServerClient();

    const result = await client.auth.getUser();

    expect(result.error).toBeNull();
    expect(result.data.user?.id).toBe(user.id);
    expect(requests.map(({ method, url }) => `${method} ${url}`)).toEqual([
      `POST ${refreshUrl}`,
      `GET ${userUrl}`
    ]);
    const [refreshRequest, userRequest] = requests;
    expect(refreshRequest.headers.get("apikey")).toBe(publishableKey);
    expect(await refreshRequest.json()).toEqual({
      refresh_token: expiredSession.refresh_token
    });
    expect(userRequest.headers.get("authorization")).toBe(
      `Bearer ${refreshedSession.access_token}`
    );

    expect(cookieStore.set).toHaveBeenCalledExactlyOnceWith(
      cookieName,
      expect.stringMatching(/^base64-/),
      DEFAULT_COOKIE_OPTIONS
    );
    const [, value] = cookieStore.set.mock.calls[0];
    const savedSession = JSON.parse(
      Buffer.from(
        value.slice(cookieEncodingPrefix.length),
        "base64url"
      ).toString("utf8")
    );
    expect(savedSession).toMatchObject({
      access_token: refreshedSession.access_token,
      refresh_token: refreshedSession.refresh_token,
      expires_at: refreshedSession.expires_at
    });
  });

  it("clears the expired cookie when the refresh token is rejected", async () => {
    const requests = stubAuthFetch(
      Response.json(
        {
          error_code: "refresh_token_not_found",
          msg: "Refresh token not found"
        },
        { status: 400 }
      )
    );
    const client = await createSupabaseServerClient();

    const result = await client.auth.getUser();

    expect(result.data.user).toBeNull();
    expect(result.error).toMatchObject({ code: "refresh_token_not_found" });
    expect(requests.map(({ method, url }) => `${method} ${url}`)).toEqual([
      `POST ${refreshUrl}`
    ]);
    expect(cookieStore.set).toHaveBeenCalledExactlyOnceWith(cookieName, "", {
      ...DEFAULT_COOKIE_OPTIONS,
      maxAge: 0
    });
  });
});

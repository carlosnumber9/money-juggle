import type { CookieOptions } from "@supabase/ssr";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  getAll: vi.fn(),
  set: vi.fn(),
  logAuthEvent: vi.fn()
}));

vi.mock("server-only", () => ({}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: mocks.createServerClient
}));
vi.mock("next/headers", () => ({
  cookies: async () => ({ getAll: mocks.getAll, set: mocks.set })
}));
vi.mock("@/lib/supabase/env", () => ({
  getSupabaseConfig: () => ({
    url: "https://project.supabase.co",
    publishableKey: "sb_publishable_test"
  })
}));
vi.mock("@/lib/auth/authLogging", () => ({
  logAuthEvent: mocks.logAuthEvent,
  sanitizeAuthError: () => ({ message: "Cookie writes unavailable" })
}));

import { createSupabaseServerClient } from "./server";

type CookieAdapter = {
  getAll(): { name: string; value: string }[];
  setAll(
    values: { name: string; value: string; options: CookieOptions }[]
  ): void;
};

async function getCookieAdapter() {
  await createSupabaseServerClient();
  return mocks.createServerClient.mock.calls[0][2].cookies as CookieAdapter;
}

describe("authenticated Supabase server client", () => {
  beforeEach(() => {
    mocks.set.mockReset();
    mocks.getAll.mockReturnValue([
      { name: "sb-project-auth-token", value: "existing-session" }
    ]);
  });

  it("uses the publishable key and forwards request cookies", async () => {
    const adapter = await getCookieAdapter();

    expect(mocks.createServerClient).toHaveBeenCalledWith(
      "https://project.supabase.co",
      "sb_publishable_test",
      expect.any(Object)
    );
    expect(adapter.getAll()).toEqual([
      { name: "sb-project-auth-token", value: "existing-session" }
    ]);
  });

  it("preserves refreshed cookie options without logging cookie values", async () => {
    const adapter = await getCookieAdapter();
    const options = { httpOnly: true, secure: true, path: "/" };

    adapter.setAll([
      { name: "sb-project-auth-token", value: "renewed-session", options }
    ]);

    expect(mocks.set).toHaveBeenCalledWith(
      "sb-project-auth-token",
      "renewed-session",
      options
    );
    expect(JSON.stringify(mocks.logAuthEvent.mock.calls)).not.toContain(
      "renewed-session"
    );
  });

  it("tolerates read-only server component cookie stores", async () => {
    const adapter = await getCookieAdapter();
    mocks.set.mockImplementation(() => {
      throw new Error("Cookie writes unavailable");
    });

    expect(() =>
      adapter.setAll([
        {
          name: "sb-project-auth-token",
          value: "private-session",
          options: {}
        }
      ])
    ).not.toThrow();
    expect(mocks.logAuthEvent).toHaveBeenCalledWith(
      "warn",
      "Supabase cookie write skipped by Next.js.",
      expect.objectContaining({ hasSupabaseAuthCookie: true })
    );
    expect(JSON.stringify(mocks.logAuthEvent.mock.calls)).not.toContain(
      "private-session"
    );
  });
});

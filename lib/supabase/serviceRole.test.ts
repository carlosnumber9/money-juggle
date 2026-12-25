import { afterEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createClient: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@supabase/supabase-js", () => ({
  createClient: mocks.createClient
}));
vi.mock("@/lib/supabase/env", () => ({
  getSupabaseConfig: () => ({
    url: "https://project.supabase.co",
    publishableKey: "sb_publishable_test"
  })
}));

import { createSupabaseServiceRoleClient } from "./serviceRole";

afterEach(() => vi.unstubAllEnvs());

describe("Supabase service-role client", () => {
  it("disables persisted sessions and automatic refresh", () => {
    vi.stubEnv(
      "SUPABASE_SECRET_KEYS",
      JSON.stringify({ default: "sb_secret_test", other: "unused" })
    );

    createSupabaseServiceRoleClient();

    expect(mocks.createClient).toHaveBeenCalledWith(
      "https://project.supabase.co",
      "sb_secret_test",
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  });

  it.each([undefined, "", "not-json", "null", "[]", "{}", '{"default":42}'])(
    "rejects invalid elevated configuration before creating a client: %s",
    (value) => {
      vi.stubEnv("SUPABASE_SECRET_KEYS", value);

      expect(createSupabaseServiceRoleClient).toThrow();
      expect(mocks.createClient).not.toHaveBeenCalled();
    }
  );
});

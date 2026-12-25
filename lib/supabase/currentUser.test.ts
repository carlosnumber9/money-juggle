import { describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getUser: mocks.getUser }
  })
}));

import { getCurrentSupabaseUser } from "./currentUser";

describe("validated Supabase user lookup", () => {
  it("returns the user validated by the authenticated client", async () => {
    const user = { id: "owner-id", email: "owner@example.test" };
    mocks.getUser.mockResolvedValue({ data: { user }, error: null });

    await expect(getCurrentSupabaseUser()).resolves.toEqual(user);
    expect(mocks.getUser).toHaveBeenCalledOnce();
  });

  it("returns no user when authentication has expired", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: "Session expired" }
    });

    await expect(getCurrentSupabaseUser()).resolves.toBeNull();
  });

  it("fails closed when the authentication service cannot be reached", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    mocks.getUser.mockRejectedValue(new Error("Service unavailable"));

    await expect(getCurrentSupabaseUser()).resolves.toBeNull();
  });
});

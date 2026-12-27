import { expect, it, vi } from "vitest";
import { createSupabaseQueryMock } from "../shared/supabaseQueryMock.testSupport";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ from: mocks.from })
}));

import { listBankConnectionHealth } from "./listConnectionHealth";

it("keeps Trade Republic linked, with one reconnect action and separate balance and movement results", async () => {
  const connections = createSupabaseQueryMock([
    {
      id: "internal",
      status: "linked",
      consent_expires_at: null,
      provider_metadata: { private: "provider-session" },
      institutions: { name: "Trade Republic", country: "ES" }
    }
  ]);
  const outcome = {
    started_at: "2026-10-04T15:00:00Z",
    finished_at: "2026-10-04T15:10:00Z"
  };
  mocks.from
    .mockReturnValueOnce(connections)
    .mockReturnValueOnce(
      createSupabaseQueryMock({
        ...outcome,
        status: "failed",
        metadata: {
          failures: [
            { provider_error: "ASPSP_ACCOUNT_NOT_ACCESSIBLE", http_status: 400 }
          ]
        }
      })
    )
    .mockReturnValueOnce(
      createSupabaseQueryMock({ ...outcome, status: "succeeded", metadata: {} })
    );
  expect(await listBankConnectionHealth("owner")).toEqual([
    {
      id: "internal",
      name: "Trade Republic",
      status: "linked",
      authorizationFailure: null,
      balances: {
        status: "failed",
        failure: "account-inaccessible",
        checkedAt: outcome.finished_at
      },
      transactions: { status: "succeeded", checkedAt: outcome.finished_at },
      action: { kind: "reconnect", name: "Trade Republic", country: "ES" }
    }
  ]);
  expect(connections.eq).toHaveBeenCalledWith("user_id", "owner");
  expect(connections.eq).toHaveBeenCalledWith("provider", "enable_banking");
});

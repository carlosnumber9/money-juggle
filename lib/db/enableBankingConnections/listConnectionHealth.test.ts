import { beforeEach, expect, it, vi } from "vitest";
import { createSupabaseQueryMock } from "../shared/supabaseQueryMock.testSupport";

const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({ from: mocks.from })
}));

import { listBankConnectionHealth } from "./listConnectionHealth";

beforeEach(() => {
  mocks.from.mockReset();
});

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

it("shows only the preferred connection for each bank and loads health only for selected rows", async () => {
  const connection = (
    id: string,
    name: string,
    status: string,
    createdAt: string
  ) => ({
    id,
    institution_id: name,
    status,
    created_at: createdAt,
    consent_expires_at: null,
    provider_metadata: {},
    institutions: { name, country: "ES" }
  });
  const connections = createSupabaseQueryMock([
    connection("tr-failed", "Trade Republic", "error", "2026-10-04"),
    connection("tr-current", "Trade Republic", "linked", "2026-10-03"),
    connection("ing-revoked", "ING", "revoked", "2026-10-02"),
    connection("tr-older", "trade republic", "linked", "2026-10-01"),
    connection("ing-expired", "ING", "expired", "2026-09-30"),
    connection("caixa-active", "CaixaBank", "linked", "2026-09-29"),
    connection("caixa-expired", "CaixaBank", "expired", "2026-09-28")
  ]);
  const tradeRepublic = createSupabaseQueryMock({
    status: "failed",
    started_at: "2026-10-05",
    metadata: {
      failures: [{ provider_error: "ASPSP_ACCOUNT_NOT_ACCESSIBLE" }]
    }
  });
  mocks.from
    .mockReturnValueOnce(connections)
    .mockReturnValueOnce(tradeRepublic)
    .mockReturnValue(createSupabaseQueryMock());

  const rows = await listBankConnectionHealth("owner");

  expect(rows.map(({ id }) => id)).toEqual([
    "tr-current",
    "ing-revoked",
    "caixa-active"
  ]);
  expect(rows[0]?.action).toEqual({
    kind: "reconnect",
    name: "Trade Republic",
    country: "ES"
  });
  expect(tradeRepublic.eq).toHaveBeenCalledWith(
    "bank_connection_id",
    "tr-current"
  );
  expect(
    mocks.from.mock.calls.filter(([table]) => table === "sync_runs")
  ).toHaveLength(4);
});

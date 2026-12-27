import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createSupabaseQueryMock } from "../shared/supabaseQueryMock.testSupport";
const mocks = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/serviceRole", () => ({
  createSupabaseServiceRoleClient: () => ({ from: mocks.from })
}));
import { getConnectionForReconnection } from "./reconnection";

const aspsp = {
  name: "ING",
  country: "ES",
  maximum_consent_validity: 90 * 86400,
  logo: "",
  psu_types: ["personal"],
  beta: false,
  auth_methods: []
};
const input = { userId: "owner", bankConnectionId: "connection", aspsp };
const stored = {
  id: "connection",
  status: "expired",
  created_at: "2026-07-01T00:00:00Z",
  institutions: { name: "ING", country: "ES" },
  provider_metadata: {}
};

describe("reconnection authorization", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-04T16:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());
  it("scopes eligibility to the authenticated owner and provider", async () => {
    const query = createSupabaseQueryMock(stored);
    mocks.from.mockReturnValue(query);
    await expect(getConnectionForReconnection(input)).resolves.toEqual(stored);
    expect(query.eq).toHaveBeenCalledWith("user_id", "owner");
    expect(query.eq).toHaveBeenCalledWith("provider", "enable_banking");
  });
  it("rejects an unknown or other-owner connection", async () => {
    mocks.from.mockReturnValue(createSupabaseQueryMock(null));
    await expect(getConnectionForReconnection(input)).rejects.toThrow(
      "cannot be reauthorized"
    );
  });
  it("rejects an institution mismatch", async () => {
    mocks.from.mockReturnValue(createSupabaseQueryMock(stored));
    await expect(
      getConnectionForReconnection({
        ...input,
        aspsp: { ...aspsp, country: "DE" }
      })
    ).rejects.toThrow("cannot be reauthorized");
  });
  it("does not replace a linked session with valid consent", async () => {
    mocks.from.mockReturnValue(createSupabaseQueryMock(null));
    mocks.from.mockReturnValueOnce(
      createSupabaseQueryMock({
        ...stored,
        status: "linked",
        consent_expires_at: "2026-12-01T00:00:00Z"
      })
    );
    await expect(getConnectionForReconnection(input)).rejects.toThrow(
      "cannot be reauthorized"
    );
  });
  it("allows reconnection in place on persisted account-inaccessible evidence without changing consent status", async () => {
    const linked = {
      ...stored,
      status: "linked",
      consent_expires_at: "2026-12-01T00:00:00Z"
    };
    const balances = createSupabaseQueryMock({
      status: "failed",
      started_at: "2026-10-04T15:00:00Z",
      metadata: {
        failures: [
          { provider_error: "ASPSP_ACCOUNT_NOT_ACCESSIBLE", http_status: 400 }
        ]
      }
    });
    const movements = createSupabaseQueryMock(null);
    mocks.from
      .mockReturnValueOnce(createSupabaseQueryMock(linked))
      .mockReturnValueOnce(balances)
      .mockReturnValueOnce(movements);
    await expect(getConnectionForReconnection(input)).resolves.toEqual(linked);
    expect(balances.eq).toHaveBeenCalledWith("user_id", "owner");
    expect(balances.eq).toHaveBeenCalledWith(
      "bank_connection_id",
      "connection"
    );
    expect(balances.in).toHaveBeenCalledWith("metadata->>kind", ["balances"]);
    expect(movements.in).toHaveBeenCalledWith("metadata->>kind", [
      "transactions",
      "transaction_backfill"
    ]);
  });
  it("does not let a previous authorization's evidence enable reconnect for a newer session", async () => {
    const authorizedAt = "2026-10-04T15:30:00.000Z";
    const balances = createSupabaseQueryMock(null);
    const movements = createSupabaseQueryMock(null);
    mocks.from
      .mockReturnValueOnce(
        createSupabaseQueryMock({
          ...stored,
          status: "linked",
          consent_expires_at: "2026-12-01T00:00:00Z",
          provider_metadata: { session_authorized_at: authorizedAt }
        })
      )
      .mockReturnValueOnce(balances)
      .mockReturnValueOnce(movements);
    await expect(getConnectionForReconnection(input)).rejects.toThrow(
      "cannot be reauthorized"
    );
    expect(balances.gte).toHaveBeenCalledWith("started_at", authorizedAt);
    expect(movements.gte).toHaveBeenCalledWith("started_at", authorizedAt);
  });
  it("uses the latest authorization clock when retrying an old connection", async () => {
    mocks.from.mockReturnValue(
      createSupabaseQueryMock({
        ...stored,
        status: "linking",
        provider_metadata: { linking_started_at: "2026-10-04T15:50:00Z" }
      })
    );
    await expect(getConnectionForReconnection(input)).rejects.toThrow(
      "cannot be reauthorized"
    );
    mocks.from.mockReturnValue(
      createSupabaseQueryMock({
        ...stored,
        status: "linking",
        provider_metadata: { linking_started_at: "2026-10-04T15:45:00Z" }
      })
    );
    await expect(getConnectionForReconnection(input)).resolves.toMatchObject({
      status: "linking"
    });
  });
});

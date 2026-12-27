import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  allowed: vi.fn(),
  findAspsp: vi.fn(),
  reconnection: vi.fn(),
  createAuthorization: vi.fn(),
  persist: vi.fn()
}));

vi.mock("@/lib/supabase/currentUser", () => ({
  getCurrentSupabaseUser: mocks.user
}));
vi.mock("@/lib/auth/allowlist", () => ({ isEmailAllowed: mocks.allowed }));
vi.mock("@/lib/db/enableBankingConnections", () => ({
  createLinkingEnableBankingConnection: mocks.persist
}));
vi.mock("@/lib/db/enableBankingConnections/reconnection", () => ({
  getConnectionForReconnection: mocks.reconnection,
  ReconnectionNotEligibleError: class ReconnectionNotEligibleError extends Error {}
}));
vi.mock("./createAuthorization", () => ({
  createAuthorization: mocks.createAuthorization
}));
vi.mock("./findAspsp", () => ({ findAspsp: mocks.findAspsp }));

import { EnableBankingTransportError } from "@/lib/enableBanking/client/requestError";
import { handleStartRequest } from "./startFlow";

const owner = { id: "owner", email: "private@example.com" };
const aspsp = { name: "Trade Republic", country: "ES" };
const connection = { id: "existing", status: "linked" };

function request(connectionId: string) {
  const form = new FormData();
  form.set("bankConnectionId", connectionId);
  form.set("aspspName", aspsp.name);
  form.set("country", aspsp.country);
  return new NextRequest(
    "https://example.com/api/bank-connections/enable-banking/start",
    {
      method: "POST",
      body: form
    }
  );
}

describe("bank reconnection start", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.user.mockResolvedValue(owner);
    mocks.allowed.mockReturnValue(true);
    mocks.findAspsp.mockResolvedValue(aspsp);
    mocks.reconnection.mockResolvedValue(connection);
    mocks.createAuthorization.mockResolvedValue({
      state: "server-state",
      authorization: { url: "https://bank.example.com/authorize" }
    });
  });

  it("uses the allowlisted owner's existing connection for the new authorization", async () => {
    const response = await handleStartRequest(request("existing"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(
      "https://bank.example.com/authorize"
    );
    expect(mocks.reconnection).toHaveBeenCalledWith({
      userId: "owner",
      bankConnectionId: "existing",
      aspsp
    });
    expect(mocks.persist).toHaveBeenCalledWith(
      expect.objectContaining({
        reconnectConnection: connection,
        state: "server-state"
      })
    );
  });

  it("does not call the provider for a forbidden owner or fall back to a new connection for a blank ID", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.allowed.mockReturnValueOnce(false);
    const forbidden = await handleStartRequest(request("existing"));
    expect(forbidden.headers.get("location")).toContain("status=not-allowed");
    const malformed = await handleStartRequest(request(""));
    expect(malformed.headers.get("location")).toContain(
      "status=reconnection-unavailable"
    );
    expect(mocks.findAspsp).not.toHaveBeenCalled();
    expect(mocks.createAuthorization).not.toHaveBeenCalled();
    expect(mocks.persist).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledOnce();
  });

  it("keeps the existing connection unchanged and logs safe transport diagnostics on provider failure", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.createAuthorization.mockRejectedValue(
      new EnableBankingTransportError("network")
    );
    const response = await handleStartRequest(request("existing"));
    expect(response.headers.get("location")).toBe(
      "https://example.com/bank-connection-result?status=provider-error"
    );
    expect(mocks.persist).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledWith("Enable Banking start failed", {
      operation: "reconnect",
      phase: "authorization-start",
      outcome: "provider-error",
      failure_kind: "unavailable",
      transport: "network"
    });
  });
});

import type { BankConnectionHealthRow, BankFailureKind } from "@/definitions";
import { hasExpiredConsent } from "@/lib/enableBanking/sessionStatus";
import { getRecord } from "./records";

type Connection = {
  status: string;
  created_at: string;
  consent_expires_at: string | null;
  provider_metadata: unknown;
};

export function getConnectionHealthStatus(
  connection: Connection,
  now: Date
): BankConnectionHealthRow["status"] {
  switch (connection.status) {
    case "linked":
      return hasExpiredConsent(connection.consent_expires_at, now)
        ? "expired"
        : "linked";
    case "revoked":
    case "expired":
    case "error":
      return connection.status;
    case "linking": {
      const startedAt = getRecord(
        connection.provider_metadata
      ).linking_started_at;
      const elapsed =
        now.getTime() -
        Date.parse(
          typeof startedAt === "string" ? startedAt : connection.created_at
        );
      return elapsed >= 15 * 60 * 1000 ? "error" : "linking";
    }
    default:
      return "unknown";
  }
}

export function getAuthorizationFailure(metadata: unknown): BankFailureKind {
  const failure = getRecord(metadata).authorization_failure;
  switch (failure) {
    case "expired":
    case "revoked":
    case "account-inaccessible":
    case "permission":
    case "invalid-request":
    case "unavailable":
    case "rate-limited":
      return failure;
    default:
      return "unknown";
  }
}

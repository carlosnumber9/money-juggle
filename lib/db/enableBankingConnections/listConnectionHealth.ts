import "server-only";

import {
  ENABLE_BANKING_PROVIDER,
  type BankConnectionHealthRow
} from "@/definitions";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hasInaccessibleAccount, readBankSyncHealth } from "./healthEvidence";
import {
  getAuthorizationFailure,
  getConnectionHealthStatus
} from "./healthStatus";
import { readPendingReconnection } from "./pendingSession";
import { getRecord } from "./records";

export async function listBankConnectionHealth(
  userId: string
): Promise<BankConnectionHealthRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("bank_connections")
    .select(
      "id,status,created_at,consent_expires_at,provider_metadata,institutions(name,country)"
    )
    .eq("user_id", userId)
    .eq("provider", ENABLE_BANKING_PROVIDER)
    .order("created_at", { ascending: false });
  if (error) throw new Error("Could not load bank connections for Settings.");
  const now = new Date();
  return Promise.all(
    (data ?? []).map(async (connection): Promise<BankConnectionHealthRow> => {
      const institution = Array.isArray(connection.institutions)
        ? connection.institutions[0]
        : connection.institutions;
      const metadata = getRecord(connection.provider_metadata);
      const status = getConnectionHealthStatus(connection, now);
      const health =
        status === "linked"
          ? await readBankSyncHealth(supabase, userId, connection)
          : ({
              balances: { status: "unchecked" },
              transactions: { status: "unchecked" }
            } as const);
      const canReconnect =
        status === "revoked" ||
        status === "expired" ||
        status === "error" ||
        hasInaccessibleAccount(health);
      const pending =
        status === "error"
          ? readPendingReconnection(metadata.pending_reconnection)
          : null;
      const needsReview =
        pending && Date.parse(pending.expiresAt) > now.getTime();
      return {
        id: connection.id,
        name: institution?.name ?? "Banco sin identificar",
        status,
        authorizationFailure:
          connection.status === "error"
            ? getAuthorizationFailure(metadata)
            : null,
        ...health,
        action: needsReview
          ? { kind: "review" }
          : canReconnect && institution?.name && institution.country
            ? {
                kind: "reconnect",
                name: institution.name,
                country: institution.country
              }
            : null
      };
    })
  );
}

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
      "id,institution_id,status,created_at,consent_expires_at,provider_metadata,institutions(name,country)"
    )
    .eq("user_id", userId)
    .eq("provider", ENABLE_BANKING_PROVIDER)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false });
  if (error) throw new Error("Could not load bank connections for Settings.");
  const now = new Date();
  const candidates = (data ?? []).map((connection) => ({
    connection,
    institution: Array.isArray(connection.institutions)
      ? connection.institutions[0]
      : connection.institutions,
    status: getConnectionHealthStatus(connection, now)
  }));
  const preferredByBank = new Map<string, (typeof candidates)[number]>();
  for (const candidate of candidates) {
    const name = candidate.institution?.name.trim().toLowerCase();
    const key = name
      ? `name:${name}`
      : `institution:${candidate.connection.institution_id}`;
    const existing = preferredByBank.get(key);
    if (
      !existing ||
      connectionPriority(candidate.status) > connectionPriority(existing.status)
    ) {
      preferredByBank.set(key, candidate);
    }
  }

  return Promise.all(
    [...preferredByBank.values()].map(
      async ({
        connection,
        institution,
        status
      }): Promise<BankConnectionHealthRow> => {
        const metadata = getRecord(connection.provider_metadata);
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
      }
    )
  );
}

function connectionPriority(status: BankConnectionHealthRow["status"]) {
  if (status === "linked") return 2;
  if (status === "linking") return 1;
  return 0;
}

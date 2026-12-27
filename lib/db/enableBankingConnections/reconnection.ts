import "server-only";

import {
  ENABLE_BANKING_PROVIDER,
  type EnableBankingAspsp
} from "@/definitions";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/serviceRole";
import { hasInaccessibleAccount, readBankSyncHealth } from "./healthEvidence";
import { getConnectionHealthStatus } from "./healthStatus";

export class ReconnectionNotEligibleError extends Error {
  constructor() {
    super("This bank connection cannot be reauthorized.");
  }
}

export async function getConnectionForReconnection(input: {
  userId: string;
  bankConnectionId: string;
  aspsp: EnableBankingAspsp;
}) {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase
    .from("bank_connections")
    .select(
      "id,user_id,institution_id,status,provider_state,provider_metadata,consent_expires_at,created_at,institutions(name,country)"
    )
    .eq("id", input.bankConnectionId)
    .eq("user_id", input.userId)
    .eq("provider", ENABLE_BANKING_PROVIDER)
    .maybeSingle();
  if (error) throw new Error(`Could not load reconnection: ${error.message}`);
  const institution = Array.isArray(data?.institutions)
    ? data.institutions[0]
    : data?.institutions;
  if (
    !data ||
    institution?.name !== input.aspsp.name ||
    institution?.country !== input.aspsp.country
  ) {
    throw new ReconnectionNotEligibleError();
  }
  const status = getConnectionHealthStatus(data, new Date());
  if (
    status === "expired" ||
    status === "revoked" ||
    status === "error" ||
    (status === "linked" &&
      hasInaccessibleAccount(
        await readBankSyncHealth(supabase, input.userId, data)
      ))
  )
    return data;
  throw new ReconnectionNotEligibleError();
}

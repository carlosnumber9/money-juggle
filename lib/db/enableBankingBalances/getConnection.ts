import "server-only";

import { ENABLE_BANKING_PROVIDER } from "@/definitions";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/serviceRole";

import type { StoredConnectionForBalanceSync } from "./types";

export async function getConnectionForBalanceSync({
  userId,
  bankConnectionId
}: {
  userId: string;
  bankConnectionId: string;
}): Promise<StoredConnectionForBalanceSync | null> {
  const supabase = createSupabaseServiceRoleClient();
  const { data, error } = await supabase
    .from("bank_connections")
    .select(
      `
      id,
      user_id,
      status,
      provider_session_id,
      consent_expires_at,
      provider_rate_limited_until,
      institutions ( name ),
      accounts (
        id,
        provider_account_id,
        status,
        currency
      )
    `
    )
    .eq("id", bankConnectionId)
    .eq("user_id", userId)
    .eq("provider", ENABLE_BANKING_PROVIDER)
    .maybeSingle();

  if (error) {
    throw new Error(
      `Could not load connection for balance sync: ${error.message}`
    );
  }

  if (!data) {
    return null;
  }

  return {
    id: data.id,
    institution_name: (Array.isArray(data.institutions)
      ? data.institutions[0]
      : data.institutions
    )?.name,
    user_id: data.user_id,
    status: data.status,
    provider_session_id: data.provider_session_id,
    consent_expires_at: data.consent_expires_at,
    provider_rate_limited_until: data.provider_rate_limited_until,
    accounts: (data.accounts ?? []).filter(
      (account) => account.status === "active"
    )
  };
}

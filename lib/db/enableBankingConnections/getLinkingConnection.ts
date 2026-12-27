import "server-only";

import type { StoredBankConnection } from "@/definitions";
import { ENABLE_BANKING_PROVIDER } from "@/definitions";
import { createSupabaseServiceRoleClient } from "@/lib/supabase/serviceRole";

export async function getLinkingConnectionByState({
  state
}: {
  state: string;
}): Promise<StoredBankConnection | null> {
  const supabase = createSupabaseServiceRoleClient();

  const { data, error } = await supabase
    .from("bank_connections")
    .select("id,user_id,institution_id,status,provider_state")
    .eq("provider", ENABLE_BANKING_PROVIDER)
    .eq("provider_state", state)
    .eq("status", "linking")
    .maybeSingle();

  if (error) {
    throw new Error(`Could not load bank connection: ${error.message}`);
  }

  console.info("Enable Banking linking connection lookup completed", {
    phase: "callback-state",
    found: Boolean(data)
  });

  return data;
}

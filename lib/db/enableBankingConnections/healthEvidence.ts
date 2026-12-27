import "server-only";

import type { BankResourceHealth } from "@/definitions";
import {
  classifyEnableBankingFailure,
  getSafeProviderCode
} from "@/lib/enableBanking/client/providerErrors";
import type { createSupabaseServiceRoleClient } from "@/lib/supabase/serviceRole";
import { getRecord } from "./records";

type SyncRun = {
  status: string;
  started_at: string;
  finished_at: string | null;
  metadata: unknown;
};

export async function readBankSyncHealth(
  supabase: ReturnType<typeof createSupabaseServiceRoleClient>,
  userId: string,
  connection: { id: string; provider_metadata: unknown }
) {
  const [balances, transactions] = await Promise.all([
    latestRun(["balances"]),
    latestRun(["transactions", "transaction_backfill"])
  ]);
  return { balances, transactions };

  async function latestRun(kinds: string[]): Promise<BankResourceHealth> {
    let query = supabase
      .from("sync_runs")
      .select("status,started_at,finished_at,metadata")
      .eq("user_id", userId)
      .eq("bank_connection_id", connection.id)
      .in("metadata->>kind", kinds)
      .in("status", ["succeeded", "partial", "failed"])
      .order("started_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(1);
    const authorizedAt = getRecord(
      connection.provider_metadata
    ).session_authorized_at;
    if (
      typeof authorizedAt === "string" &&
      Number.isFinite(Date.parse(authorizedAt))
    ) {
      query = query.gte("started_at", new Date(authorizedAt).toISOString());
    }
    const { data, error } = await query.maybeSingle();
    if (error) throw new Error("Could not load bank sync health.");
    return getBankResourceHealth(data);
  }
}

export function getBankResourceHealth(run: SyncRun | null): BankResourceHealth {
  if (!run) return { status: "unchecked" };
  const checkedAt = run.finished_at ?? run.started_at;
  if (run.status === "succeeded") return { status: "succeeded", checkedAt };
  if (run.status !== "partial" && run.status !== "failed") {
    return { status: "unchecked" };
  }

  const metadata = getRecord(run.metadata);
  const failures = [metadata.failures, metadata.warnings]
    .flatMap((value): unknown[] => (Array.isArray(value) ? value : []))
    .map(getRecord)
    .map((failure) => {
      const code = getSafeProviderCode(failure.provider_error);
      if (code) return classifyEnableBankingFailure(code, failure.http_status);
      if (failure.rate_limited === true) return "rate-limited";
      if (
        failure.failure_kind === "unavailable" ||
        failure.failure_kind === "invalid-request"
      ) {
        return failure.failure_kind;
      }
      return classifyEnableBankingFailure(undefined, failure.http_status);
    });

  const failure =
    (
      [
        "revoked",
        "expired",
        "account-inaccessible",
        "permission",
        "invalid-request",
        "rate-limited",
        "unavailable",
        "unknown"
      ] as const
    ).find((kind) => failures.includes(kind)) ?? "unknown";
  return { status: run.status, checkedAt, failure };
}

export function hasInaccessibleAccount(
  health: Awaited<ReturnType<typeof readBankSyncHealth>>
) {
  return [health.balances, health.transactions].some(
    (resource) =>
      (resource.status === "failed" || resource.status === "partial") &&
      resource.failure === "account-inaccessible"
  );
}

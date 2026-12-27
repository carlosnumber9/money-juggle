import { INITIAL_BANK_NAMES, type BankFailureKind } from "@/definitions";
import {
  getEnableBankingErrorMetadata,
  getSafeProviderCode,
  isEnableBankingRateLimitError
} from "@/lib/enableBanking/client/providerErrors";

export type AccountSyncFailure = {
  account_id: string;
  http_status?: number;
  provider_error?: string;
  failure_kind: BankFailureKind;
  rate_limited: boolean;
};

export function getSafeSyncBankName(name: unknown) {
  return INITIAL_BANK_NAMES.find((bank) => bank === name) ?? "other";
}

export function getAccountSyncFailure({
  accountId,
  error
}: {
  accountId: string;
  error: unknown;
}): AccountSyncFailure {
  const { http_status, provider_error, failure_kind } =
    getEnableBankingErrorMetadata(error);

  return {
    account_id: accountId,
    http_status,
    provider_error: getSafeProviderCode(provider_error),
    failure_kind,
    rate_limited: isEnableBankingRateLimitError(error)
  };
}

export function areAllFailuresRateLimited(
  failures: AccountSyncFailure[]
): boolean {
  return (
    failures.length > 0 && failures.every((failure) => failure.rate_limited)
  );
}

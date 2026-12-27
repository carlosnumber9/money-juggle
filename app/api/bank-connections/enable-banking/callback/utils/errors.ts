import {
  EnableBankingRequestError,
  EnableBankingTransportError
} from "@/lib/enableBanking/client/requestError";
import {
  getEnableBankingErrorMetadata,
  getEnableBankingErrorStatus
} from "@/lib/enableBanking/client/providerErrors";

import { BankAccountMatchError } from "@/lib/db/enableBankingConnections/accountMatching";

export function getPublicErrorStatus(error: unknown): string {
  if (error instanceof BankAccountMatchError) return "account-match-required";
  if (
    error instanceof EnableBankingRequestError ||
    error instanceof EnableBankingTransportError
  ) {
    return getEnableBankingErrorStatus(error);
  }

  if (error instanceof Error && error.message.startsWith("Missing ")) {
    return "server-config-error";
  }

  return "callback-error";
}

export function getPublicErrorMetadata(error: unknown) {
  if (error instanceof BankAccountMatchError) {
    return { phase: "account-matching", reason: error.reason };
  }
  return getEnableBankingErrorMetadata(error);
}

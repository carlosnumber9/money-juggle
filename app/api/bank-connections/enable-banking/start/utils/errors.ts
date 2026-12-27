import { ReconnectionNotEligibleError } from "@/lib/db/enableBankingConnections/reconnection";
import { getEnableBankingErrorStatus } from "@/lib/enableBanking/client/providerErrors";
import {
  EnableBankingRequestError,
  EnableBankingTransportError
} from "@/lib/enableBanking/client/requestError";

export function getPublicErrorStatus(error: unknown): string {
  if (error instanceof ReconnectionNotEligibleError) {
    return "reconnection-unavailable";
  }
  if (
    error instanceof EnableBankingRequestError ||
    error instanceof EnableBankingTransportError
  ) {
    return getEnableBankingErrorStatus(error);
  }

  if (error instanceof Error && error.message.startsWith("Missing ")) {
    return "server-config-error";
  }

  return "connection-start-error";
}

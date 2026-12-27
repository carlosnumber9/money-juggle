import { getEnableBankingErrorMetadata } from "@/lib/enableBanking/client/providerErrors";
import { isPrivateConfigurationError } from "./privateConfigError";

export function getErrorMetadata(error: unknown) {
  return {
    operation: "application-check",
    ...getEnableBankingErrorMetadata(error),
    ...(isPrivateConfigurationError(error)
      ? { failure_kind: "invalid-request" }
      : {})
  };
}

import type { StoredBankConnection } from "@/definitions";
import { failEnableBankingConnection } from "@/lib/db/enableBankingConnections";
import {
  classifyEnableBankingFailure,
  getSafeProviderCode
} from "@/lib/enableBanking/client/providerErrors";

export async function storeProviderError(input: {
  connection: StoredBankConnection;
  providerError: string;
}) {
  const provider_error = getSafeProviderCode(input.providerError) ?? "UNKNOWN";
  const authorization_failure = classifyEnableBankingFailure(
    provider_error,
    undefined
  );
  console.warn("Enable Banking callback returned an authorization error", {
    phase: "callback-parameters",
    provider_error,
    failure_kind: authorization_failure
  });
  await failEnableBankingConnection({
    userId: input.connection.user_id,
    bankConnectionId: input.connection.id,
    providerState: input.connection.provider_state,
    providerStatus: "provider-cancelled",
    message: "Enable Banking returned an authorization error.",
    metadata: {
      provider_error,
      authorization_failure
    }
  });
}

export async function storeMissingCode(connection: StoredBankConnection) {
  await failEnableBankingConnection({
    userId: connection.user_id,
    bankConnectionId: connection.id,
    providerState: connection.provider_state,
    providerStatus: "missing-code",
    message: "Enable Banking callback did not include an authorization code."
  });
}

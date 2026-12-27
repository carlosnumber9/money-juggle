import "server-only";

import type { EnableBankingPsuHeaders } from "@/definitions";
import { getEnableBankingConfig } from "@/lib/enableBanking/env";
import { createEnableBankingJwt } from "@/lib/enableBanking/jwt";

import { getSafeErrorMessage } from "./errorMessage";
import { readEnableBankingError } from "./errorResponse";
import {
  EnableBankingRequestError,
  EnableBankingTransportError
} from "./requestError";

export async function requestEnableBanking<T>(
  path: string,
  options: {
    method?: "GET" | "POST";
    body?: unknown;
    psuHeaders?: EnableBankingPsuHeaders;
  } = {}
): Promise<T> {
  const config = getEnableBankingConfig();
  const jwt = createEnableBankingJwt({
    applicationId: config.applicationId,
    privateKey: config.privateKey
  });
  const url = new URL(`${config.apiBaseUrl}${path}`);
  const response = await fetch(url.toString(), {
    method: options.method ?? "GET",
    headers: {
      ...options.psuHeaders,
      Accept: "application/json",
      Authorization: `Bearer ${jwt}`,
      ...(options.body ? { "Content-Type": "application/json" } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
    cache: "no-store"
  }).catch((error: unknown) => {
    const timedOut =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    throw new EnableBankingTransportError(timedOut ? "timeout" : "network");
  });

  if (!response.ok) {
    const providerError = await readEnableBankingError(response);

    throw new EnableBankingRequestError(
      getSafeErrorMessage(response.status, providerError),
      response.status,
      providerError
    );
  }

  return (await response.json().catch(() => {
    throw new EnableBankingTransportError("invalid-response", response.status);
  })) as T;
}

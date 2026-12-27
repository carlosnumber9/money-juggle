import type { EnableBankingErrorResponse } from "@/definitions";

export class EnableBankingRequestError extends Error {
  constructor(
    message: string,
    readonly status?: number,
    readonly providerError?: EnableBankingErrorResponse
  ) {
    super(message);
    this.name = "EnableBankingRequestError";
  }
}

export class EnableBankingTransportError extends Error {
  constructor(
    readonly kind: "network" | "timeout" | "invalid-response",
    readonly status?: number
  ) {
    super("Could not read the Enable Banking response.");
    this.name = "EnableBankingTransportError";
  }
}

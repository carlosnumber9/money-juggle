import type { BankFailureKind } from "@/definitions";
import {
  EnableBankingRequestError,
  EnableBankingTransportError
} from "./requestError";

const providerFailureKinds = {
  EXPIRED_SESSION: "expired",
  CLOSED_SESSION: "expired",
  REVOKED_SESSION: "revoked",
  ASPSP_ACCOUNT_NOT_ACCESSIBLE: "account-inaccessible",
  ACCOUNT_DOES_NOT_EXIST: "account-inaccessible",
  ACCESS_DENIED: "permission",
  ASPSP_PSU_ACTION_REQUIRED: "permission",
  ASPSP_PAYMENT_NOT_ACCESSIBLE: "permission",
  NO_ACCOUNTS_ADDED: "permission",
  access_denied: "permission",
  ALREADY_AUTHORIZED: "invalid-request",
  DATE_FROM_IN_FUTURE: "invalid-request",
  DATE_TO_WITHOUT_DATE_FROM: "invalid-request",
  INVALID_ACCOUNT_ID: "invalid-request",
  INVALID_HOST: "invalid-request",
  INVALID_PAYMENT: "invalid-request",
  PAYMENT_LIMIT_EXCEEDED: "invalid-request",
  PAYMENT_NOT_AUTHORIZED: "permission",
  PAYMENT_NOT_FINALIZED: "invalid-request",
  PAYMENT_NOT_FOUND: "invalid-request",
  PAYMENT_SUBMISSION_NOT_DEFERRED: "invalid-request",
  PAYMENT_SUBMISSION_NOT_SUPPORTED: "invalid-request",
  REDIRECT_URI_NOT_ALLOWED: "invalid-request",
  SESSION_DOES_NOT_EXIST: "permission",
  TRANSACTION_DOES_NOT_EXIST: "invalid-request",
  UNTRUSTED_PAYMENT_PARTY: "permission",
  WEBHOOK_URI_NOT_ALLOWED: "invalid-request",
  WRONG_ASPSP_PROVIDED: "invalid-request",
  WRONG_CONTINUATION_KEY: "invalid-request",
  WRONG_CREDENTIALS_PROVIDED: "permission",
  WRONG_DATE_INTERVAL: "invalid-request",
  WRONG_REQUEST_PARAMETERS: "invalid-request",
  WRONG_SESSION_STATUS: "permission",
  WRONG_TRANSACTIONS_PERIOD: "invalid-request",
  WRONG_AUTHORIZATION_CODE: "invalid-request",
  EXPIRED_AUTHORIZATION_CODE: "invalid-request",
  PSU_HEADER_INVALID: "invalid-request",
  PSU_HEADER_NOT_PROVIDED: "invalid-request",
  AUTHORIZATION_NOT_PROVIDED: "invalid-request",
  UNAUTHORIZED_ACCESS: "invalid-request",
  UNAUTHORIZED_IP: "invalid-request",
  ASPSP_ERROR: "unavailable",
  ASPSP_TIMEOUT: "unavailable",
  ASPSP_RATE_LIMIT_EXCEEDED: "rate-limited"
} as const satisfies Record<string, BankFailureKind>;

export function getSafeProviderCode(code: unknown) {
  return typeof code === "string" && Object.hasOwn(providerFailureKinds, code)
    ? (code as keyof typeof providerFailureKinds)
    : undefined;
}

export function getSafeHttpStatus(status: unknown) {
  return typeof status === "number" &&
    Number.isInteger(status) &&
    status >= 100 &&
    status <= 599
    ? status
    : undefined;
}

export function classifyEnableBankingFailure(
  code: unknown,
  httpStatus: unknown
): BankFailureKind {
  const knownCode = getSafeProviderCode(code);
  const status = getSafeHttpStatus(httpStatus);
  if (knownCode) return providerFailureKinds[knownCode];
  if (status === 429) return "rate-limited";
  if (status === 408 || (status && status >= 500)) return "unavailable";
  if (status === 403) return "permission";
  if (status === 400 || status === 401 || status === 404 || status === 422) {
    return "invalid-request";
  }
  return "unknown";
}

export function getEnableBankingErrorStatus(error: unknown): string {
  if (isEnableBankingRateLimitError(error)) return "aspsp-rate-limited";
  if (error instanceof EnableBankingTransportError) {
    return error.kind === "timeout" ? "aspsp-timeout" : "provider-error";
  }
  if (!(error instanceof EnableBankingRequestError)) {
    return "provider-error";
  }

  switch (error.providerError?.error) {
    case "EXPIRED_SESSION":
    case "CLOSED_SESSION":
    case "REVOKED_SESSION":
      return "reconnection-required";
    case "REDIRECT_URI_NOT_ALLOWED":
      return "redirect-uri-not-allowed";
    case "NO_ACCOUNTS_ADDED":
      return "no-accounts-added";
    case "WRONG_ASPSP_PROVIDED":
      return "wrong-aspsp";
    case "ACCESS_DENIED":
      return "provider-access-denied";
    case "ASPSP_ACCOUNT_NOT_ACCESSIBLE":
    case "ACCOUNT_DOES_NOT_EXIST":
      return "account-not-accessible";
    case "WRONG_REQUEST_PARAMETERS":
      return "wrong-request-parameters";
    case "WRONG_AUTHORIZATION_CODE":
    case "EXPIRED_AUTHORIZATION_CODE":
      return "authorization-code-error";
    case "PSU_HEADER_INVALID":
    case "PSU_HEADER_NOT_PROVIDED":
      return "psu-header-error";
    case "ASPSP_ERROR":
      return "aspsp-error";
    case "ASPSP_RATE_LIMIT_EXCEEDED":
      return "aspsp-rate-limited";
    case "ASPSP_TIMEOUT":
      return "aspsp-timeout";
    case "AUTHORIZATION_NOT_PROVIDED":
    case "UNAUTHORIZED_ACCESS":
    case "UNAUTHORIZED_IP":
      return "provider-authentication-error";
    default:
      return "provider-error";
  }
}

export function getEnableBankingErrorMetadata(error: unknown) {
  if (error instanceof EnableBankingTransportError) {
    const http_status = getSafeHttpStatus(error.status);
    return {
      failure_kind: "unavailable" as const,
      transport: error.kind,
      ...(http_status ? { http_status } : {})
    };
  }
  if (error instanceof EnableBankingRequestError) {
    const http_status = getSafeHttpStatus(error.status);
    const provider_error = getSafeProviderCode(error.providerError?.error);
    return {
      http_status,
      provider_error: provider_error ?? "UNKNOWN",
      failure_kind: classifyEnableBankingFailure(provider_error, http_status)
    };
  }

  const code =
    error instanceof Error ? (error as { code?: unknown }).code : null;
  const configFailure =
    error instanceof Error &&
    (error.message.startsWith("Missing ENABLE_BANKING_") ||
      code === "ENOENT" ||
      code === "EACCES" ||
      code === "ERR_INVALID_URL" ||
      (typeof code === "string" && code.startsWith("ERR_OSSL_")));
  return {
    failure_kind: configFailure
      ? ("invalid-request" as const)
      : ("unknown" as const)
  };
}

export function isEnableBankingRateLimitError(error: unknown): boolean {
  return (
    error instanceof EnableBankingRequestError &&
    (error.status === 429 ||
      error.providerError?.error === "ASPSP_RATE_LIMIT_EXCEEDED")
  );
}

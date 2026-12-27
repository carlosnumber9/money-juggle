import { describe, expect, it } from "vitest";

import {
  classifyEnableBankingFailure,
  getEnableBankingErrorMetadata,
  getEnableBankingErrorStatus,
  isEnableBankingRateLimitError
} from "./providerErrors";
import {
  EnableBankingRequestError,
  EnableBankingTransportError
} from "./requestError";

describe("Enable Banking provider errors", () => {
  it("classifies an ASPSP rate limit", () => {
    const error = new EnableBankingRequestError("Rate limited", 429, {
      error: "ASPSP_RATE_LIMIT_EXCEEDED",
      message: "Provider limit",
      detail: { retry: "later" }
    });

    expect(getEnableBankingErrorStatus(error)).toBe("aspsp-rate-limited");
    expect(isEnableBankingRateLimitError(error)).toBe(true);
    expect(getEnableBankingErrorMetadata(error)).toEqual({
      http_status: 429,
      provider_error: "ASPSP_RATE_LIMIT_EXCEEDED",
      failure_kind: "rate-limited"
    });
  });

  it("also treats a generic HTTP 429 as a rate limit", () => {
    expect(
      isEnableBankingRateLimitError(
        new EnableBankingRequestError("Rate limited", 429)
      )
    ).toBe(true);
  });

  it("does not classify unrelated errors as rate limits", () => {
    expect(isEnableBankingRateLimitError(new Error("Network failed"))).toBe(
      false
    );
  });
  it.each([
    ["EXPIRED_SESSION", 400, "expired"],
    ["REVOKED_SESSION", 403, "revoked"],
    ["ASPSP_ACCOUNT_NOT_ACCESSIBLE", 400, "account-inaccessible"],
    ["ACCOUNT_DOES_NOT_EXIST", 404, "account-inaccessible"],
    ["ACCESS_DENIED", 400, "permission"],
    ["access_denied", undefined, "permission"],
    ["WRONG_CONTINUATION_KEY", 400, "invalid-request"],
    ["PSU_HEADER_NOT_PROVIDED", 400, "invalid-request"],
    [undefined, 422, "invalid-request"],
    [undefined, 503, "unavailable"],
    ["ASPSP_TIMEOUT", 400, "unavailable"],
    [undefined, 429, "rate-limited"],
    ["UNRECOGNIZED_ERROR", 418, "unknown"]
  ])(
    "classifies provider code %s with HTTP %s as %s",
    (code, status, expected) => {
      expect(classifyEnableBankingFailure(code, status)).toBe(expected);
    }
  );

  it("logs only a safe fallback when the payload, including its code, is untrusted", () => {
    expect(
      getEnableBankingErrorMetadata(
        new EnableBankingRequestError("sensitive", 400, {
          error: "LOOKS_LIKE_A_SECRET",
          message: "sensitive",
          detail: "sensitive"
        })
      )
    ).toEqual({
      http_status: 400,
      provider_error: "UNKNOWN",
      failure_kind: "invalid-request"
    });
    expect(getEnableBankingErrorMetadata(new Error("sensitive"))).toEqual({
      failure_kind: "unknown"
    });
    expect(
      getEnableBankingErrorMetadata(new EnableBankingTransportError("network"))
    ).toEqual({ failure_kind: "unavailable", transport: "network" });
    expect(
      getEnableBankingErrorMetadata(
        new EnableBankingTransportError("invalid-response", 200)
      )
    ).toEqual({
      failure_kind: "unavailable",
      transport: "invalid-response",
      http_status: 200
    });
  });
});

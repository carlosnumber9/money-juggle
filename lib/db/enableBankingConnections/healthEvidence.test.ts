import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { getBankResourceHealth } from "./healthEvidence";

const startedAt = "2026-10-04T15:25:00.000Z";
const finishedAt = "2026-10-04T15:30:00.000Z";
const run = {
  status: "failed",
  started_at: startedAt,
  finished_at: finishedAt
};

describe("bank sync health evidence", () => {
  it("classifies historical account failures without exposing stored details", () => {
    expect(
      getBankResourceHealth({
        ...run,
        metadata: {
          failures: [
            {
              provider_error: "ASPSP_ACCOUNT_NOT_ACCESSIBLE",
              http_status: 400,
              message: "private details",
              provider_account_id: "provider-account"
            }
          ]
        }
      })
    ).toEqual({
      status: "failed",
      failure: "account-inaccessible",
      checkedAt: finishedAt
    });
  });

  it("recognizes failed provider requests during pagination as partial", () => {
    expect(
      getBankResourceHealth({
        ...run,
        status: "partial",
        metadata: { warnings: [{ http_status: 504 }] }
      })
    ).toEqual({
      status: "partial",
      failure: "unavailable",
      checkedAt: finishedAt
    });
  });

  it("recognizes logged transport failures with no provider response", () => {
    expect(
      getBankResourceHealth({
        ...run,
        metadata: { failures: [{ failure_kind: "unavailable" }] }
      })
    ).toEqual({
      status: "failed",
      failure: "unavailable",
      checkedAt: finishedAt
    });
  });

  it("does not infer consent state from an unrecognized failure", () => {
    expect(
      getBankResourceHealth({
        ...run,
        metadata: { failures: [{ provider_error: "SOMETHING_UNRECOGNIZED" }] }
      })
    ).toEqual({ status: "failed", failure: "unknown", checkedAt: finishedAt });
  });

  it("labels the latest successful run as successful and no run as unchecked", () => {
    expect(
      getBankResourceHealth({ ...run, status: "succeeded", metadata: {} })
    ).toEqual({ status: "succeeded", checkedAt: finishedAt });
    expect(getBankResourceHealth(null)).toEqual({ status: "unchecked" });
  });
});

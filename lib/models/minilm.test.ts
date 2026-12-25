import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  env: {
    allowRemoteModels: true,
    useFSCache: true,
    localModelPath: ""
  },
  pipeline: vi.fn(),
  extract: vi.fn()
}));
vi.mock("server-only", () => ({}));
vi.mock("@huggingface/transformers", () => ({
  env: mocks.env,
  pipeline: mocks.pipeline
}));

describe("local MiniLM adapter", () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.pipeline.mockReset().mockResolvedValue(mocks.extract);
    mocks.extract.mockReset().mockImplementation(async (texts: string[]) => ({
      tolist: () => texts.map(() => [0.6, 0.8])
    }));
  });

  it("uses only local q8 CPU inference and normalized mean pooling", async () => {
    const { embedCategoryRuleTexts } = await import("./minilm");

    await expect(
      embedCategoryRuleTexts(["Synthetic description"], Infinity)
    ).resolves.toEqual([[0.6, 0.8]]);
    expect(mocks.env).toEqual({
      allowRemoteModels: false,
      useFSCache: false,
      localModelPath: path.join(process.cwd(), ".server-models/")
    });
    expect(mocks.pipeline).toHaveBeenCalledWith(
      "feature-extraction",
      "MiniLM",
      {
        dtype: "q8",
        device: "cpu",
        session_options: {
          intraOpNumThreads: 1,
          interOpNumThreads: 1,
          executionMode: "sequential"
        }
      }
    );
    expect(mocks.extract).toHaveBeenCalledWith(["Synthetic description"], {
      pooling: "mean",
      normalize: true
    });
  });

  it("batches inputs and reuses the initialized extractor", async () => {
    const { embedCategoryRuleTexts } = await import("./minilm");
    const texts = Array.from({ length: 17 }, (_, index) => `Text ${index}`);

    await expect(embedCategoryRuleTexts(texts, Infinity)).resolves.toHaveLength(
      17
    );
    await embedCategoryRuleTexts(["Another text"], Infinity);

    expect(mocks.pipeline).toHaveBeenCalledOnce();
    expect(mocks.extract.mock.calls.map(([batch]) => batch.length)).toEqual([
      16, 1, 1
    ]);
  });

  it("rejects an exhausted deadline before running inference", async () => {
    const { embedCategoryRuleTexts } = await import("./minilm");

    await expect(
      embedCategoryRuleTexts(["Synthetic description"], 0)
    ).rejects.toThrow("time budget exceeded");
    expect(mocks.extract).not.toHaveBeenCalled();
  });

  it("retries initialization after a failed model load", async () => {
    const { embedCategoryRuleTexts } = await import("./minilm");
    mocks.pipeline.mockRejectedValueOnce(new Error("Model unavailable"));

    await expect(
      embedCategoryRuleTexts(["Synthetic description"], Infinity)
    ).rejects.toThrow("Model unavailable");
    await expect(
      embedCategoryRuleTexts(["Synthetic description"], Infinity)
    ).resolves.toEqual([[0.6, 0.8]]);
    expect(mocks.pipeline).toHaveBeenCalledTimes(2);
  });
});

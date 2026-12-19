import { describe, expect, it } from "vite-plus/test";
import { PARTS } from "#/config";
import { resultPraise } from "#/controller/result-praise";
import type { ResultSummary } from "#/controller/result";

const parts = PARTS.map((part) => ({ part, fc: false, ap: false })) as ResultSummary["parts"];

describe("演奏をほめることば", () => {
  it("たたけた割合に応じてことばを変える", () => {
    expect(resultPraise({ parts, percentage: 49 }).text).toContain("たのしかった");
    expect(resultPraise({ parts, percentage: 50 }).text).toContain("すてきな");
    expect(resultPraise({ parts, percentage: 80 }).text).toContain("いきが ぴったり");
  });
  it("FC と AP は割合より優先し、AP を最も優先する", () => {
    const achieved = parts.map((part, i) => ({ ...part, fc: i < 2, ap: i === 1 }));
    expect(resultPraise({ parts: achieved, percentage: 100 }).text).toContain("ハンドベル");
    expect(
      resultPraise({ parts: achieved.map((part) => ({ ...part, ap: false })), percentage: 0 }).text,
    ).toContain("フルコンボ");
  });
});

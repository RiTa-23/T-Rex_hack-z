import { describe, expect, it } from "vite-plus/test";
import type { CheerTally } from "#/cheer/protocol";
import type { PartId } from "#/config";
import type { Grade, Judge } from "#/controller/judge";
import type { Phase } from "#/controller/phase";
import { generateResult } from "#/controller/result";
import { toTimeline } from "#/timeline/timeline";

function result(grades: Grade[], notes = grades.length) {
  const score = toTimeline<PartId>(
    Array.from({ length: notes }, (_, i) => ({ time: i * 100, value: "taiko" })),
  );
  return generateResult({
    now: 10000,
    score,
    notes: toTimeline<PartId>([]),
    hits: toTimeline<PartId>([]),
    judges: toTimeline<Judge>(
      grades.map((grade, i) => ({ time: i * 100, value: { part: "taiko", grade } })),
    ),
    phases: toTimeline<Phase>([]),
    cheers: toTimeline<CheerTally>([]),
  }).parts;
}

describe("楽器ごとのリザルト", () => {
  it("ミスの前後で最高コンボを数える", () => {
    expect(result(["perfect", "good", "miss", "perfect"])[0]).toMatchObject({
      points: 25,
      maxCombo: 2,
      fc: false,
      ap: false,
    });
  });
  it("通り過ぎたノーツは Miss に数え、コンボも途切れる", () => {
    expect(result(["perfect", "pass", "miss", "perfect"])[0]).toMatchObject({
      maxCombo: 1,
      fc: false,
      counts: { perfect: 2, good: 0, miss: 2 },
    });
  });
  it("全ノーツを叩けば FC、すべて perfect なら AP も付く", () => {
    expect(result(["perfect", "good"])[0]).toMatchObject({ fc: true, ap: false });
    expect(result(["perfect", "perfect"])[0]).toMatchObject({ fc: true, ap: true });
  });
  it("ノーツがない・未判定が残るときは FC と AP を付けない", () => {
    expect(result([])[0]).toMatchObject({ fc: false, ap: false });
    expect(result(["perfect"], 2)[0]).toMatchObject({ fc: false, ap: false });
  });
});

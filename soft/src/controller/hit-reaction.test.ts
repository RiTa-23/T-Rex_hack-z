import { describe, expect, it } from "vite-plus/test";

import type { CharacterId } from "#/config";
import { createHitReaction } from "#/controller/hit-reaction";
import { Timeline } from "#/timeline/timeline";

const setup = () => {
  const hits = new Timeline<CharacterId>();
  const { newHits } = createHitReaction(hits);
  const parts = (now: number) => newHits(now).map((hit) => hit.value);
  return { hits, newHits, parts };
};

describe("createHitReaction", () => {
  it("最初は、now より前に叩かれたものをすべて返す", () => {
    const { hits, newHits } = setup();
    hits.add([
      { time: -5, value: "taiko" },
      { time: 10, value: "handbell" },
      { time: 30, value: "triangle" },
    ]);
    expect(newHits(20)).toEqual([
      { time: -5, value: "taiko" },
      { time: 10, value: "handbell" },
    ]);
  });

  it("2 回目からは、前に取ったあとに叩かれたものだけを返す", () => {
    const { hits, parts } = setup();
    hits.add({ time: 10, value: "taiko" });
    expect(parts(20)).toEqual(["taiko"]);
    hits.add({ time: 25, value: "handbell" });
    expect(parts(40)).toEqual(["handbell"]);
    expect(parts(60)).toEqual([]);
  });

  it("now ちょうどに叩かれたものは次に回し、取りこぼさない", () => {
    const { hits, parts } = setup();
    hits.add({ time: 20, value: "taiko" });
    expect(parts(20)).toEqual([]);
    expect(parts(21)).toEqual(["taiko"]);
  });

  it("同時に叩かれたものは、どれも 1 回ずつ返す", () => {
    const { hits, parts } = setup();
    hits.add([
      { time: 10, value: "taiko" },
      { time: 10, value: "handbell" },
    ]);
    // 同じ時刻どうしの順序は Timeline が保証しないので、並びは見ない。
    expect(parts(20).sort()).toEqual(["handbell", "taiko"]);
    expect(parts(40)).toEqual([]);
  });

  it("now が巻き戻っても、返したものをもう一度は返さない", () => {
    const { hits, parts } = setup();
    hits.add([
      { time: 10, value: "taiko" },
      { time: 30, value: "handbell" },
    ]);
    expect(parts(40)).toEqual(["taiko", "handbell"]);
    expect(parts(20)).toEqual([]);
    expect(parts(40)).toEqual([]);
  });

  it("取り終えた時刻より前に、あとから足された記録は返さない", () => {
    const { hits, parts } = setup();
    parts(20);
    hits.add({ time: 15, value: "taiko" });
    expect(parts(40)).toEqual([]);
  });
});

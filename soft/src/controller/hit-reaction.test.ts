import { describe, expect, it } from "vite-plus/test";

import type { CharacterId } from "#/config";
import { createHitReaction } from "#/controller/hit-reaction";
import { Timeline } from "#/timeline/timeline";

const setup = () => {
  const hits = new Timeline<CharacterId>();
  const calls: unknown[][] = [];
  const { update } = createHitReaction(hits, {
    hit: (part, time) => calls.push(["hit", part, time]),
    update: (time) => calls.push(["update", time]),
  });
  return { hits, calls, update };
};

describe("createHitReaction", () => {
  it("叩かれたパートと時刻を伝えてから、いまの姿にさせる", () => {
    const { hits, calls, update } = setup();
    hits.add({ time: 10, value: "taiko" });
    update(16);
    expect(calls).toEqual([
      ["hit", "taiko", 10],
      ["update", 16],
    ]);
  });

  it("同じ記録を 2 度は伝えない", () => {
    const { hits, calls, update } = setup();
    hits.add({ time: 10, value: "taiko" });
    update(16);
    update(32);
    expect(calls.filter(([name]) => name === "hit")).toHaveLength(1);
  });

  it("叩かれていなくても、毎回いまの姿にさせる", () => {
    const { calls, update } = setup();
    update(16);
    expect(calls).toEqual([["update", 16]]);
  });
});

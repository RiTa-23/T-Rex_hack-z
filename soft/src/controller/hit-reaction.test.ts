import { describe, expect, it } from "vite-plus/test";

import type { CharacterId } from "#/config";
import { createHitReaction } from "#/controller/hit-reaction";
import { Timeline } from "#/timeline/timeline";

const setup = () => {
  const hits = new Timeline<CharacterId>();
  const calls: unknown[][] = [];
  const { update } = createHitReaction(hits, {
    hop: (part, time) => calls.push(["hop", part, time]),
    update: (time) => calls.push(["update", time]),
  });
  return { hits, calls, update };
};

describe("createHitReaction", () => {
  it("叩かれたパートを、叩かれた時刻で跳ねさせてから、いまの姿にする", () => {
    const { hits, calls, update } = setup();
    hits.add({ time: 10, value: "taiko" });
    update(16);
    expect(calls).toEqual([
      ["hop", "taiko", 10],
      ["update", 16],
    ]);
  });

  it("同じ記録で 2 度は跳ねさせない", () => {
    const { hits, calls, update } = setup();
    hits.add({ time: 10, value: "taiko" });
    update(16);
    update(32);
    expect(calls.filter(([name]) => name === "hop")).toHaveLength(1);
  });

  it("叩かれていなくても、毎回いまの姿にする", () => {
    const { calls, update } = setup();
    update(16);
    expect(calls).toEqual([["update", 16]]);
  });
});

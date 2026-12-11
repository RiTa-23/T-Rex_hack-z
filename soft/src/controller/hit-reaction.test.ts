import { describe, expect, it } from "vite-plus/test";

import type { CharacterId } from "#/config";
import { createHitReaction } from "#/controller/hit-reaction";
import { Timeline } from "#/timeline/timeline";

const setup = () => {
  const hits = new Timeline<CharacterId>();
  const calls: [CharacterId, number][] = [];
  const { update } = createHitReaction(hits, (part, time) => calls.push([part, time]));
  return { hits, calls, update };
};

describe("createHitReaction", () => {
  it("叩かれたパートと、叩かれた時刻を渡す", () => {
    const { hits, calls, update } = setup();
    hits.add({ time: 10, value: "taiko" });
    update(16);
    expect(calls).toEqual([["taiko", 10]]);
  });

  it("同じ記録で 2 度は呼ばない", () => {
    const { hits, calls, update } = setup();
    hits.add({ time: 10, value: "taiko" });
    update(16);
    update(32);
    expect(calls).toHaveLength(1);
  });

  it("叩かれていなければ呼ばない", () => {
    const { calls, update } = setup();
    update(16);
    expect(calls).toEqual([]);
  });
});

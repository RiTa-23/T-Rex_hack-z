import { describe, expect, it } from "vite-plus/test";

import type { CharacterId } from "#/config";
import { createPlayStore } from "#/play-store";
import { Timeline } from "#/timeline/timeline";

const setup = () => {
  const hits = new Timeline<CharacterId>();
  const score = new Timeline<CharacterId>();
  return { hits, score, ...createPlayStore({ now: 0, hits, score }) };
};

describe("createPlayStore", () => {
  it("update した時刻が state から読める", () => {
    const { state, update } = setup();
    update(120);
    expect(state.now).toBe(120);
  });

  it("渡した記録と譜面を、そのまま参照で持つ", () => {
    const { state, hits, score } = setup();
    expect(state.hits).toBe(hits);
    expect(state.score).toBe(score);
  });

  it("あとから積まれた記録も state から見える", () => {
    const { state, hits } = setup();
    hits.add({ time: 10, value: "taiko" });
    expect(state.hits.entries).toEqual([{ time: 10, value: "taiko" }]);
  });
});

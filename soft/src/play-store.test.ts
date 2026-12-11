import { describe, expect, it } from "vite-plus/test";

import type { PartId } from "#/config";
import { createPlayStore } from "#/play-store";
import { Timeline } from "#/timeline/timeline";

const setup = () => {
  const hits = new Timeline<PartId>();
  const score = new Timeline<PartId>();
  const notes = new Timeline<PartId>();
  return { hits, score, notes, ...createPlayStore({ now: 0, hits, score, notes }) };
};

describe("createPlayStore", () => {
  it("update した時刻が state から読める", () => {
    const { state, update } = setup();
    update(120);
    expect(state.now).toBe(120);
  });

  it("渡した記録と譜面を、そのまま参照で持つ", () => {
    const { state, hits, score, notes } = setup();
    expect(state.hits).toBe(hits);
    expect(state.score).toBe(score);
    expect(state.notes).toBe(notes);
  });

  it("あとから積まれた記録も state から見える", () => {
    const { state, hits } = setup();
    hits.add({ time: 10, value: "taiko" });
    expect(state.hits.entries).toEqual([{ time: 10, value: "taiko" }]);
  });
});

import { describe, expect, it } from "vite-plus/test";

import type { PartId } from "#/config";
import type { Judge } from "#/controller/judge";
import { createPlayStore } from "#/play-store/play-store";
import { Timeline } from "#/timeline/timeline";

const setup = () => {
  const hits = new Timeline<PartId>();
  const score = new Timeline<PartId>();
  const notes = new Timeline<PartId>();
  const judges = new Timeline<Judge>();
  return {
    hits,
    score,
    notes,
    judges,
    ...createPlayStore({ now: 0, hits, score, notes, judges }),
  };
};

describe("createPlayStore", () => {
  it("update した時刻が state から読める", () => {
    const { state, update } = setup();
    update(120);
    expect(state.now).toBe(120);
  });

  it("渡した記録と譜面を、そのまま参照で持つ", () => {
    const { state, hits, score, notes, judges } = setup();
    expect(state.hits).toBe(hits);
    expect(state.score).toBe(score);
    expect(state.notes).toBe(notes);
    expect(state.judges).toBe(judges);
  });

  it("あとから積まれた記録も state から見える", () => {
    const { state, hits } = setup();
    hits.add({ time: 10, value: "taiko" });
    expect(state.hits.entries).toEqual([{ time: 10, value: "taiko" }]);
  });
});

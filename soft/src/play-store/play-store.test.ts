import { describe, expect, it } from "vite-plus/test";

import type { CheerTally } from "#/cheer/protocol";
import type { PartId } from "#/config";
import type { Judge } from "#/controller/judge";
import type { Phase } from "#/controller/phase";
import { createPlayStore } from "#/play-store/play-store";
import { Timeline } from "#/timeline/timeline";

const setup = () => {
  const hits = new Timeline<PartId>();
  const score = new Timeline<PartId>();
  const notes = new Timeline<PartId>();
  const judges = new Timeline<Judge>();
  const phases = new Timeline<Phase>();
  const cheers = new Timeline<CheerTally>();
  return {
    hits,
    score,
    notes,
    judges,
    phases,
    cheers,
    ...createPlayStore({ now: 0, hits, score, notes, judges, phases, cheers }),
  };
};

describe("createPlayStore", () => {
  it("update した時刻が state から読める", () => {
    const { state, update } = setup();
    update(120);
    expect(state.now).toBe(120);
  });

  it("渡した記録と譜面を、そのまま参照で持つ", () => {
    const { state, hits, score, notes, judges, phases, cheers } = setup();
    expect(state.hits).toBe(hits);
    expect(state.score).toBe(score);
    expect(state.notes).toBe(notes);
    expect(state.judges).toBe(judges);
    expect(state.phases).toBe(phases);
    expect(state.cheers).toBe(cheers);
  });

  it("あとから積まれた記録も state から見える", () => {
    const { state, hits } = setup();
    hits.add({ time: 10, value: "taiko" });
    expect(state.hits.entries).toEqual([{ time: 10, value: "taiko" }]);
  });
});

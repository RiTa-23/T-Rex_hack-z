import { describe, expect, it } from "vite-plus/test";

import type { CharacterId } from "#/config";
import { createPlayStore } from "#/play-store";
import { Timeline } from "#/timeline/timeline";

const setup = () => {
  const { state, advance } = createPlayStore();
  return { state, advance, hits: new Timeline<CharacterId>() };
};

describe("createPlayStore", () => {
  it("最初はどのパートも叩かれていない", () => {
    expect(createPlayStore().state.lastHitAt).toEqual({
      taiko: -Infinity,
      handbell: -Infinity,
      castanets: -Infinity,
      triangle: -Infinity,
    });
  });

  it("進めると、時刻と、叩かれたパートの最後の時刻が入る", () => {
    const { state, advance, hits } = setup();
    hits.add([
      { time: 10, value: "taiko" },
      { time: 15, value: "taiko" },
      { time: 12, value: "handbell" },
    ]);
    advance(20, hits);
    expect(state.now).toBe(20);
    expect(state.lastHitAt.taiko).toBe(15);
    expect(state.lastHitAt.handbell).toBe(12);
    expect(state.lastHitAt.triangle).toBe(-Infinity);
  });

  it("進めたあとに叩かれたぶんは、次に進めたときに入る", () => {
    const { state, advance, hits } = setup();
    hits.add({ time: 10, value: "taiko" });
    advance(20, hits);
    hits.add({ time: 25, value: "taiko" });
    advance(40, hits);
    expect(state.lastHitAt.taiko).toBe(25);
  });

  it("now ちょうどに叩かれたぶんは次に回し、取りこぼさない", () => {
    const { state, advance, hits } = setup();
    hits.add({ time: 20, value: "taiko" });
    advance(20, hits);
    expect(state.lastHitAt.taiko).toBe(-Infinity);
    advance(21, hits);
    expect(state.lastHitAt.taiko).toBe(20);
  });

  it("now が巻き戻っても、時刻は戻さない", () => {
    const { state, advance, hits } = setup();
    advance(40, hits);
    advance(20, hits);
    expect(state.now).toBe(40);
  });
});

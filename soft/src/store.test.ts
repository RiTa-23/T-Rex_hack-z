import { describe, expect, it } from "vite-plus/test";

import type { CharacterId } from "#/config";
import { advance, createStore } from "#/store";
import { Timeline } from "#/timeline/timeline";

const setup = () => ({ store: createStore(), hits: new Timeline<CharacterId>() });

describe("store", () => {
  it("最初はどのパートも叩かれていない", () => {
    expect(createStore().lastHitAt).toEqual({
      taiko: -Infinity,
      handbell: -Infinity,
      castanets: -Infinity,
      triangle: -Infinity,
    });
  });

  it("進めると、時刻と、叩かれたパートの最後の時刻が入る", () => {
    const { store, hits } = setup();
    hits.add([
      { time: 10, value: "taiko" },
      { time: 15, value: "taiko" },
      { time: 12, value: "handbell" },
    ]);
    advance(store, 20, hits);
    expect(store.now).toBe(20);
    expect(store.lastHitAt.taiko).toBe(15);
    expect(store.lastHitAt.handbell).toBe(12);
    expect(store.lastHitAt.triangle).toBe(-Infinity);
  });

  it("進めたあとに叩かれたぶんは、次に進めたときに入る", () => {
    const { store, hits } = setup();
    hits.add({ time: 10, value: "taiko" });
    advance(store, 20, hits);
    hits.add({ time: 25, value: "taiko" });
    advance(store, 40, hits);
    expect(store.lastHitAt.taiko).toBe(25);
  });

  it("now ちょうどに叩かれたぶんは次に回し、取りこぼさない", () => {
    const { store, hits } = setup();
    hits.add({ time: 20, value: "taiko" });
    advance(store, 20, hits);
    expect(store.lastHitAt.taiko).toBe(-Infinity);
    advance(store, 21, hits);
    expect(store.lastHitAt.taiko).toBe(20);
  });

  it("now が巻き戻っても、時刻は戻さない", () => {
    const { store, hits } = setup();
    advance(store, 40, hits);
    advance(store, 20, hits);
    expect(store.now).toBe(40);
  });
});

import { describe, expect, it, vi } from "vite-plus/test";
import { createTallyStore } from "#/cheer/tally-store";
import type { CheerTally } from "#/cheer/protocol";

const tally = (ranking: CheerTally["ranking"]): CheerTally => ({
  audience: 1,
  swinging: 0,
  inRhythm: 0,
  lights: "0",
  parts: "0",
  ranking,
});

describe("応援集計の引き継ぎ", () => {
  it("画面の切り替え前後の集計を保持し、購読中は変更を知らせる", () => {
    const store = createTallyStore();
    store.update(tally([]));
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    const late = tally([{ name: "おうえん", points: 12 }]);
    store.update(late);
    expect(store.get()).toEqual(late);
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    store.update(tally([]));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.get()?.ranking).toEqual([]);
  });
});

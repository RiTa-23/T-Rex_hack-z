import type { CharacterId } from "#/config";
import type { Timeline } from "#/timeline/timeline";

/** 画面を描くのに要るもの。描画は読むだけで、書き換えない。 */
export type PlayState = {
  readonly now: number;
  /** 叩かれた記録。 */
  readonly hits: Timeline<CharacterId>;
  /** 譜面。 */
  readonly score: Timeline<CharacterId>;
};

export function createPlayStore(sources: Omit<PlayState, "now">) {
  const state = { now: Number.NEGATIVE_INFINITY, ...sources };

  return {
    state: state as PlayState,
    update: (now: number) => {
      state.now = now;
    },
  };
}

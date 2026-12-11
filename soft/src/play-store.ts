import { PARTS, type CharacterId } from "#/config";
import type { Timeline } from "#/timeline/timeline";

/** 画面を描くのに要るもの。読むだけで、書き換えられるのは playStore の advance だけ。 */
export type PlayState = {
  readonly now: number;
  /** パートごとの、最後に叩かれた時刻。まだ叩かれていなければ -Infinity。 */
  readonly lastHitAt: Readonly<Record<CharacterId, number>>;
};

export function createPlayStore() {
  const lastHitAt = Object.fromEntries(
    PARTS.map((part) => [part.character, Number.NEGATIVE_INFINITY]),
  ) as Record<CharacterId, number>;
  const state = { now: Number.NEGATIVE_INFINITY, lastHitAt };

  return {
    state: state as PlayState,
    // 時刻を now まで進め、そのあいだに叩かれた記録を取り込む。
    advance: (now: number, hits: Timeline<CharacterId>) => {
      // now が戻ったときに時刻まで戻すと、取り込んだ記録をもう一度取り込んでしまう。
      if (!(now > state.now)) return;
      for (const hit of hits.between(state.now, now)) lastHitAt[hit.value] = hit.time;
      state.now = now;
    },
  };
}

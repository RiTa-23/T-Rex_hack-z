import { PARTS, type CharacterId } from "#/config";
import type { Timeline } from "#/timeline/timeline";

/** 画面を描くのに要るもの。描画は読むだけで書き換えない。 */
export type PlayStore = {
  now: number;
  /** パートごとの、最後に叩かれた時刻。まだ叩かれていなければ -Infinity。 */
  lastHitAt: Record<CharacterId, number>;
};

export function createStore(): PlayStore {
  return {
    now: Number.NEGATIVE_INFINITY,
    lastHitAt: Object.fromEntries(
      PARTS.map((part) => [part.character, Number.NEGATIVE_INFINITY]),
    ) as Record<CharacterId, number>,
  };
}

// 時刻を now まで進め、そのあいだに叩かれた記録を取り込む。
export function advance(store: PlayStore, now: number, hits: Timeline<CharacterId>) {
  // now が戻ったときに時刻まで戻すと、取り込んだ記録をもう一度取り込んでしまう。
  if (!(now > store.now)) return;
  for (const hit of hits.between(store.now, now)) store.lastHitAt[hit.value] = hit.time;
  store.now = now;
}

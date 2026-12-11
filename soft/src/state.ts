import type { CharacterId } from "#/config";
import type { Timeline } from "#/timeline/timeline";

/** 画面を描くのに要るもの。描画は毎フレームこれを受け取り、読むだけで書き換えない。 */
export type PlayState = {
  /** ミリ秒。 */
  now: number;
  hits: Timeline<CharacterId>;
};

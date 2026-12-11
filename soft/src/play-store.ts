import type { PartId } from "#/config";
import type { IReadonlyTimeline, Timeline } from "#/timeline/timeline";

/** 判定の良し悪し。いまは Good だけ。 */
export type Grade = "good";

/** 取れたノーツ 1 つぶんの判定。 */
export type Judgment = { part: PartId; grade: Grade };

export type PlayState = {
  /** いまの時刻。Clock の経過ミリ秒で、下の time はどれもこれと同じ軸。 */
  now: number;
  /** 叩かれたパートの記録。判定に関係なく、叩かれたぶんがすべて入る。time は叩かれた時刻。 */
  hits: Timeline<PartId>;
  /** 譜面。time は叩くべき時刻。プレイ中は変わらない。 */
  score: Timeline<PartId>;
  /** score のうち、まだ取られていないノーツ。 */
  notes: Timeline<PartId>;
  /** 取れたノーツの判定の記録。time は叩かれた時刻。 */
  judgments: Timeline<Judgment>;
};

export type ReadonlyPlayState = {
  readonly now: number;
  readonly hits: IReadonlyTimeline<PartId>;
  readonly score: IReadonlyTimeline<PartId>;
  readonly notes: IReadonlyTimeline<PartId>;
  readonly judgments: IReadonlyTimeline<Judgment>;
};

export function createPlayStore(state: PlayState) {
  return {
    state: state as ReadonlyPlayState,
    update: (now: number) => {
      state.now = now;
    },
  };
}

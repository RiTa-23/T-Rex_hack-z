import type { PartId } from "#/config";
import type { Judge } from "#/controller/judge";
import type { IReadonlyTimeline, Timeline } from "#/timeline/timeline";

export type PlayState = {
  /** いまの時刻。Clock の経過ミリ秒で、下の time はどれもこれと同じ軸。 */
  now: number;
  /** 叩かれたパートの記録。判定に関係なく、叩かれたぶんがすべて入る。time は叩かれた時刻。 */
  hits: Timeline<PartId>;
  /** 譜面。time は叩くべき時刻。 */
  score: IReadonlyTimeline<PartId>;
  /** score のうち、まだ判定されていないノーツ。 */
  notes: Timeline<PartId>;
  /** ノーツごとの判定の記録。time は叩かれた時刻。叩かれなかった Miss は、そのノーツが取れなくなった時刻。 */
  judges: Timeline<Judge>;
};

export type ReadonlyPlayState = {
  readonly now: number;
  readonly hits: IReadonlyTimeline<PartId>;
  readonly score: IReadonlyTimeline<PartId>;
  readonly notes: IReadonlyTimeline<PartId>;
  readonly judges: IReadonlyTimeline<Judge>;
};

export function createPlayStore(state: PlayState) {
  return {
    state: state as ReadonlyPlayState,
    update: (now: number) => {
      state.now = now;
    },
  };
}

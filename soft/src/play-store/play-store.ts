import type { CheerTally } from "#/cheer/protocol";
import type { PartId } from "#/config";
import type { Judge } from "#/controller/judge";
import type { Phase } from "#/controller/phase";
import type { IReadonlyTimeline, Timeline } from "#/timeline/timeline";

export type PlayState = {
  /** いまの時刻。Clock の経過ミリ秒で、下の time はどれもこれと同じ軸。 */
  now: number;
  /** 叩かれたパートの記録。判定に関係なく、叩かれたぶんがすべて入る。time は叩かれた時刻。 */
  hits: Timeline<PartId>;
  /** 譜面。time は叩くべき時刻。ゲームが始まるまでは空で、始まったときに入る。 */
  score: Timeline<PartId>;
  /** score のうち、まだ判定されていないノーツ。 */
  notes: Timeline<PartId>;
  /** ノーツごとの判定の記録。time は叩かれた時刻。叩かれなかった Miss (passed) は、そのノーツが叩けなくなった時刻。 */
  judges: Timeline<Judge>;
  /** ゲームの段階の記録。time はその段階に入った時刻。空なら、始まるのを待っている。 */
  phases: Timeline<Phase>;
  /** 会場の応援の集計の記録。time は届いた時刻。誰もつながっていなければ、空か、参加が 0 人の記録になる。 */
  cheers: Timeline<CheerTally>;
};

export type ReadonlyPlayState = {
  readonly now: number;
  readonly hits: IReadonlyTimeline<PartId>;
  readonly score: IReadonlyTimeline<PartId>;
  readonly notes: IReadonlyTimeline<PartId>;
  readonly judges: IReadonlyTimeline<Judge>;
  readonly phases: IReadonlyTimeline<Phase>;
  readonly cheers: IReadonlyTimeline<CheerTally>;
};

export function createPlayStore(state: PlayState) {
  return {
    state: state as ReadonlyPlayState,
    update: (now: number) => {
      state.now = now;
    },
  };
}

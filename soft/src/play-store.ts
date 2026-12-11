import type { PartId } from "#/config";
import type { IReadonlyTimeline, Timeline } from "#/timeline/timeline";

export type PlayState = {
  now: number;
  hits: Timeline<PartId>;
  score: Timeline<PartId>;
  /** score のうち、まだ取られていないノーツ。 */
  notes: Timeline<PartId>;
};

export type ReadonlyPlayState = {
  readonly now: number;
  readonly hits: IReadonlyTimeline<PartId>;
  readonly score: IReadonlyTimeline<PartId>;
  readonly notes: IReadonlyTimeline<PartId>;
};

export function createPlayStore(state: PlayState) {
  return {
    state: state as ReadonlyPlayState,
    update: (now: number) => {
      state.now = now;
    },
  };
}

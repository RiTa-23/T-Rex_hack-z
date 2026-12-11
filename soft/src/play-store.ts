import type { CharacterId } from "#/config";
import type { IReadonlyTimeline, Timeline } from "#/timeline/timeline";

export type PlayState = {
  now: number;
  hits: Timeline<CharacterId>;
  score: Timeline<CharacterId>;
};

export type ReadonlyPlayState = {
  readonly now: number;
  readonly hits: IReadonlyTimeline<CharacterId>;
  readonly score: IReadonlyTimeline<CharacterId>;
};

export function createPlayStore(state: PlayState) {
  return {
    state: state as ReadonlyPlayState,
    update: (now: number) => {
      state.now = now;
    },
  };
}

import type { CharacterId } from "#/config";
import type { ReadonlyTimeline, Timeline } from "#/timeline/timeline";

export type PlayState = {
  now: number;
  hits: Timeline<CharacterId>;
  score: Timeline<CharacterId>;
};

export type ReadonlyPlayState = {
  readonly now: number;
  readonly hits: ReadonlyTimeline<CharacterId>;
  readonly score: ReadonlyTimeline<CharacterId>;
};

export function createPlayStore(state: PlayState) {
  return {
    state: state as ReadonlyPlayState,
    update: (now: number) => {
      state.now = now;
    },
  };
}

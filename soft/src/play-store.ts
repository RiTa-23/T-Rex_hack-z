import type { CharacterId } from "#/config";
import type { ReadonlyTimeline, Timeline } from "#/timeline/timeline";

export type PlayState = {
  now: number;
  hits: Timeline<CharacterId>;
  /** 譜面。 */
  score: Timeline<CharacterId>;
};

export type ReadonlyPlayState = {
  readonly now: number;
  readonly hits: ReadonlyTimeline<CharacterId>;
  readonly score: ReadonlyTimeline<CharacterId>;
};

export function createPlayStore(sources: Omit<PlayState, "now">) {
  const state: PlayState = { now: Number.NEGATIVE_INFINITY, ...sources };

  return {
    state: state as ReadonlyPlayState,
    update: (now: number) => {
      state.now = now;
    },
  };
}

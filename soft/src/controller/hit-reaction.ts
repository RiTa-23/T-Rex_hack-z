import type { CharacterId } from "#/config";
import type { ITimelineEntry, Timeline } from "#/timeline/timeline";

// 前に取ったあとから now までに叩かれたぶんを返す。
export function createHitReaction(hits: Timeline<CharacterId>) {
  let readUntil = Number.NEGATIVE_INFINITY;

  return {
    newHits: (now: number): ITimelineEntry<CharacterId>[] => {
      // now が戻ったときに位置まで戻すと、二重に返してしまう。
      if (!(now > readUntil)) return [];
      const entries = hits.between(readUntil, now);
      readUntil = now;
      return entries;
    },
  };
}

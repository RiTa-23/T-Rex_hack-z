import type { CharacterId } from "#/config";
import type { ITimelineEntry, Timeline } from "#/timeline/timeline";

// 叩かれた記録から、新しく叩かれたぶんを取る。
// newHits に now (ミリ秒) を渡すと、前に取った時刻から now の手前までに叩かれたものを返す。
// 取り終えた時刻より前にあとから足された記録は返さない。
export function createHitReaction(hits: Timeline<CharacterId>) {
  let readUntil = Number.NEGATIVE_INFINITY;

  return {
    newHits: (now: number): ITimelineEntry<CharacterId>[] => {
      // now が前より進んでいなければ位置を動かさない。戻すと、返したものをもう一度返してしまう。
      if (!(now > readUntil)) return [];
      const entries = hits.between(readUntil, now);
      readUntil = now;
      return entries;
    },
  };
}

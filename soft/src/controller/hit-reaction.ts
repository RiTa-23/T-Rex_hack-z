import type { CharacterId } from "#/config";
import { createReader } from "#/timeline/reader";
import type { Timeline } from "#/timeline/timeline";

// 叩かれた記録を読み、新しく叩かれたぶんだけ onHit を呼ぶ。update を、いまの時刻 (ミリ秒) で繰り返し呼ぶ。
export function createHitReaction(
  hits: Timeline<CharacterId>,
  onHit: (part: CharacterId, time: number) => void,
) {
  const readHits = createReader(hits);

  return {
    update: (now: number) => {
      for (const hit of readHits(now)) onHit(hit.value, hit.time);
    },
  };
}

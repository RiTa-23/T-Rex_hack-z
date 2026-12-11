import type { CharacterId } from "#/config";
import { createReader } from "#/timeline/reader";
import type { Timeline } from "#/timeline/timeline";

type Hoppable = {
  hop: (part: CharacterId, time: number) => void;
  update: (time: number) => void;
};

// 叩かれたパートのキャラを跳ねさせる。返す関数を、毎フレームいまの時刻 (ミリ秒) で呼ぶ。
export function createHopOnHit(hits: Timeline<CharacterId>, scene: Hoppable) {
  const readHits = createReader(hits);

  return (now: number) => {
    for (const hit of readHits(now)) scene.hop(hit.value, hit.time);
    scene.update(now);
  };
}

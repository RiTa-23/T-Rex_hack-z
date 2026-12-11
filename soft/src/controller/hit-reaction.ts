import type { CharacterId } from "#/config";
import { createReader } from "#/timeline/reader";
import type { Timeline } from "#/timeline/timeline";

type Reactor = {
  hop: (part: CharacterId, time: number) => void;
  update: (time: number) => void;
};

// 叩かれたことを画面に伝える。返す関数を、毎フレームいまの時刻 (ミリ秒) で呼ぶ。
export function createHitReaction(hits: Timeline<CharacterId>, scene: Reactor) {
  const readHits = createReader(hits);

  return (now: number) => {
    for (const hit of readHits(now)) scene.hop(hit.value, hit.time);
    scene.update(now);
  };
}

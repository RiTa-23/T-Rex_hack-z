import { Container, type Renderer } from "pixi.js";
import type { CharacterId } from "#/assets/characters";
import { PART, PARTS, SCREEN } from "#/config";
import type { LoopedHits } from "#/score/loop";
import { createPart } from "./part";

// 全パートの層。設計上の画面 (FullHD) の座標で組み、実際の画面には拡大縮小で合わせる。
export async function createParts(renderer: Renderer, score: Record<CharacterId, LoopedHits>) {
  const parts = await Promise.all(PARTS.map((part) => createPart(part, score[part.character])));
  const view = new Container({ children: parts.map((part) => part.view) });

  // 左から等間隔に並べ、全体を設計上の画面の中央に寄せる。
  const lineUp = () => {
    const pitch = PART.width + PART.gap;
    const left = (SCREEN.width - (pitch * parts.length - PART.gap)) / 2;
    for (const [index, part] of parts.entries()) {
      part.view.x = left + pitch * index;
    }
  };

  // 実際の画面に縦がぴったり収まるように拡大縮小し、横は中央に置く。
  const fit = () => {
    const { width, height } = renderer.screen;
    const scale = height / SCREEN.height;
    view.scale.set(scale);
    view.x = (width - SCREEN.width * scale) / 2;
  };

  lineUp();
  fit();
  renderer.on("resize", fit);
  view.on("destroyed", () => renderer.off("resize", fit));

  /** now は曲の頭を 0 とした現在の時刻 (ミリ秒)。 */
  const update = (now: number) => {
    for (const part of parts) part.update(now);
  };

  return { view, update };
}

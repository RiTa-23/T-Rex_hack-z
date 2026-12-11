import { Container, type Renderer } from "pixi.js";
import type { CharacterId } from "#/assets/characters";
import { PART, PARTS, SCREEN } from "#/config";
import { createPart } from "./part";

// 全パートの層。設計上の画面 (FullHD) の座標で組み、実際の画面には拡大縮小で合わせる。
export async function createParts(renderer: Renderer, onTap: (part: CharacterId) => void) {
  const parts = await Promise.all(PARTS.map((config) => createPart(config, onTap)));
  const view = new Container({ children: parts.map((part) => part.view) });
  const partById = new Map(PARTS.map((config, index) => [config.character, parts[index]]));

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

  return {
    view,
    /** そのパートのキャラを、time (ミリ秒) の時点から跳ねさせる。 */
    hop: (id: CharacterId, time: number) => partById.get(id)?.hop(time),
    /** 全パートを time (ミリ秒) の時点の姿にする。毎フレーム呼ぶ。 */
    update: (time: number) => {
      for (const part of parts) part.update(time);
    },
  };
}

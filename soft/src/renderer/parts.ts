import { Container } from "pixi.js";
import { PART, PARTS, SCREEN } from "#/config";
import { createPart } from "./part";

// 全パートの層。設計上の画面 (FullHD) の座標で組み、実際の画面には拡大縮小で合わせる。
export async function createParts() {
  const parts = await Promise.all(PARTS.map(createPart));
  const view = new Container({ children: parts });

  // 左から等間隔に並べ、全体を設計上の画面の中央に寄せる。
  const lineUp = () => {
    const pitch = PART.width + PART.gap;
    const left = (SCREEN.width - (pitch * parts.length - PART.gap)) / 2;
    for (const [index, part] of parts.entries()) {
      part.x = left + pitch * index;
    }
  };

  // 毎フレーム、いまの画面に縦がぴったり収まるように拡大縮小し、横は中央に置く。
  view.onRender = ({ screen }) => {
    const scale = screen.height / SCREEN.height;
    view.scale.set(scale);
    view.x = (screen.width - SCREEN.width * scale) / 2;
  };

  lineUp();

  return view;
}

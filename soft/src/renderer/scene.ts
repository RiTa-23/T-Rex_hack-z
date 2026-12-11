import { Container } from "pixi.js";
import { PART, PARTS, SCREEN } from "#/config";
import { createBackground } from "./background";
import { createPart } from "./part";

export type Scene = {
  /** 画面に載せる描画物。 */
  view: Container;
  /** 画面の大きさに合わせて配置し直す。 */
  resize: (width: number, height: number) => void;
};

// プレイ画面の描画全体。Application は持たず、渡された大きさに合わせるだけ。
export async function createScene(): Promise<Scene> {
  const [background, parts] = await Promise.all([
    createBackground(),
    Promise.all(PARTS.map(createPart)),
  ]);

  // パートは左から等間隔に並べ、全体を設計上の画面の中央に寄せる。
  const pitch = PART.width + PART.gap;
  const left = (SCREEN.width - (pitch * parts.length - PART.gap)) / 2;
  parts.forEach((part, index) => {
    part.x = left + pitch * index;
  });

  // 設計上の画面 (FullHD) の座標で組んだ世界。背景はその奥に、画面いっぱいで置く。
  const world = new Container({ children: parts });
  const view = new Container({ children: [background.view, world] });

  // 縦がぴったり収まるように拡大縮小し、横は中央に置く。
  const fitWorld = (width: number, height: number) => {
    const scale = height / SCREEN.height;
    world.scale.set(scale);
    world.x = (width - SCREEN.width * scale) / 2;
  };

  const resize = (width: number, height: number) => {
    background.cover(width, height);
    fitWorld(width, height);
  };

  return { view, resize };
}

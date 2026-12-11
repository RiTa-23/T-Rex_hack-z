import { Container } from "pixi.js";
import { PARTS } from "#/config";
import { createBackground } from "./background";
import { computeLayout, type Layout } from "./layout";
import { createPart } from "./part";

export type Scene = {
  /** 画面に載せる描画物。 */
  view: Container;
  /** 画面の大きさに合わせて配置し直す。 */
  resize: (width: number, height: number) => void;
};

// プレイ画面の描画全体。Application は持たず、渡された大きさに合わせて描くだけ。
export async function createScene(): Promise<Scene> {
  const [background, parts] = await Promise.all([
    createBackground(),
    Promise.all(PARTS.map(createPart)),
  ]);

  // 奥から順に重ねる。
  const view = new Container({ children: [background.view, ...parts.map((part) => part.view)] });

  // パートは左から等間隔に並べる。
  const placeParts = (layout: Layout) => {
    parts.forEach((part, index) => {
      part.view.x = layout.left + layout.pitch * index;
      part.draw(layout);
    });
  };

  const resize = (width: number, height: number) => {
    const layout = computeLayout(width, height, PARTS.length);
    background.draw(layout);
    placeParts(layout);
  };

  return { view, resize };
}

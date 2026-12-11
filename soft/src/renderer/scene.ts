import { Container } from "pixi.js";
import { PARTS } from "#/config";
import { createBackground } from "./background";
import { computeLayout } from "./layout";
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

  return {
    // 奥から順に重ねる。
    view: new Container({ children: [background.view, ...parts.map((part) => part.view)] }),
    resize(width, height) {
      const layout = computeLayout(width, height, PARTS.length);
      background.draw(layout);
      // パートは左から等間隔に並べる。
      parts.forEach((part, index) => {
        part.view.x = layout.left + layout.pitch * index;
        part.draw(layout);
      });
    },
  };
}

import { Container } from "pixi.js";
import { createBackground } from "./background";
import { createField } from "./field";
import { computeLayout } from "./layout";
import type { PartConfig } from "./part";

export type Scene = {
  /** ステージに載せる描画物。 */
  view: Container;
  /** 画面の大きさに合わせて配置し直す。 */
  resize: (width: number, height: number) => void;
};

// 左から順のパート。
const PARTS: readonly PartConfig[] = [
  { character: "taiko", color: 0xf2a39b },
  { character: "handbell", color: 0xf5d07a },
  { character: "castanets", color: 0xa9d6a0 },
  { character: "triangle", color: 0x9cc7e6 },
];

// プレイ画面の描画全体。Application は持たず、渡された大きさに合わせて描くだけ。
export async function createScene(): Promise<Scene> {
  const [background, field] = await Promise.all([createBackground(), createField(PARTS)]);

  return {
    // 奥から順に重ねる。
    view: new Container({ children: [background.view, field.view] }),
    resize(width, height) {
      const layout = computeLayout(width, height, PARTS.length);
      background.draw(layout);
      field.draw(layout);
    },
  };
}

import { Container } from "pixi.js";
import { createBackground } from "./background";
import { createField, type Lane } from "./field";
import { computeLayout } from "./layout";

export type StageRenderer = {
  /** ステージに載せる描画物。 */
  view: Container;
  /** 画面の大きさに合わせて配置し直す。 */
  resize: (width: number, height: number) => void;
};

// 左から順のレーン。1 レーンに 1 キャラが対応する。
const LANES: readonly Lane[] = [
  { character: "taiko", color: 0xf2a39b },
  { character: "handbell", color: 0xf5d07a },
  { character: "castanets", color: 0xa9d6a0 },
  { character: "triangle", color: 0x9cc7e6 },
];

// プレイ画面の描画全体。Application は持たず、渡された大きさに合わせて描くだけ。
export async function createStageRenderer(): Promise<StageRenderer> {
  // 奥から順に重ねる。
  const parts = await Promise.all([createBackground(), createField(LANES)]);
  const view = new Container();
  view.addChild(...parts.map((part) => part.view));

  return {
    view,
    resize(width, height) {
      const layout = computeLayout(width, height, LANES.length);
      for (const part of parts) part.draw(layout);
    },
  };
}

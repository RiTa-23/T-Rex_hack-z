import { Container, Text } from "pixi.js";

export type StageRenderer = {
  /** ステージに載せる描画物。 */
  view: Container;
  /** 画面の大きさに合わせて配置し直す。 */
  resize: (width: number, height: number) => void;
};

// プレイ画面の描画全体。Application は持たず、渡された大きさに合わせて描くだけ。
// いまは PixiJS が動くことを確かめるための文字だけを出す。
export async function createStageRenderer(): Promise<StageRenderer> {
  const hello = new Text({
    text: "Hello, PixiJS!",
    style: { fill: 0x3b2a2a, fontSize: 48, fontWeight: "bold" },
  });
  hello.anchor.set(0.5);
  const view = new Container();
  view.addChild(hello);

  return {
    view,
    resize(width, height) {
      hello.position.set(width / 2, height / 2);
    },
  };
}

import { Container, type Renderer } from "pixi.js";
import { createBackground } from "./background";
import { createParts } from "./parts";

// プレイ画面の描画全体。層を奥から順に重ねるだけ。画面への合わせ方は、それぞれの層が自分で持つ。
export async function createScene(renderer: Renderer) {
  const [background, parts] = await Promise.all([
    createBackground(renderer),
    createParts(renderer),
  ]);

  return {
    view: new Container({ children: [background, parts.view] }),
    /** 渡された状態の絵にする。毎フレーム呼ぶ。 */
    update: parts.update,
  };
}

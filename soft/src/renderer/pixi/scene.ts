import { Container, type Renderer } from "pixi.js";
import type { CharacterId } from "#/config";
import type { Timeline } from "#/timeline/timeline";
import { createBackground } from "./background";
import { createParts } from "./parts";

// プレイ画面の描画全体。層を奥から順に重ねるだけ。画面への合わせ方は、それぞれの層が自分で持つ。
// 叩かれた記録 (hits) を渡しておくと、update のたびにそれを読んで絵を合わせる。
export async function createScene(renderer: Renderer, hits: Timeline<CharacterId>) {
  const [background, parts] = await Promise.all([
    createBackground(renderer),
    createParts(renderer, hits),
  ]);

  return {
    view: new Container({ children: [background, parts.view] }),
    /** now (ミリ秒) の時点の絵にする。毎フレーム呼ぶ。 */
    update: parts.update,
  };
}

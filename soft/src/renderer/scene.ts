import { Container, type Renderer } from "pixi.js";
import type { CharacterId } from "#/assets/characters";
import type { LoopedHits } from "#/score/loop";
import { createBackground } from "./background";
import { createParts } from "./parts";

// プレイ画面の描画全体。層を奥から順に重ねるだけ。画面への合わせ方は、それぞれの層が自分で持つ。
export async function createScene(renderer: Renderer, score: Record<CharacterId, LoopedHits>) {
  const [background, parts] = await Promise.all([
    createBackground(renderer),
    createParts(renderer, score),
  ]);

  return {
    view: new Container({ children: [background, parts.view] }),
    /** 毎フレーム呼ぶ。now は曲の頭を 0 とした現在の時刻 (ミリ秒)。 */
    update: parts.update,
  };
}

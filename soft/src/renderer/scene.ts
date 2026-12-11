import { Container } from "pixi.js";
import { createBackground } from "./background";
import { createParts } from "./parts";

// プレイ画面の描画全体。層を奥から順に重ねるだけ。画面への合わせ方は、それぞれの層が自分で持つ。
export async function createScene() {
  const layers = await Promise.all([createBackground(), createParts()]);

  return new Container({ children: layers });
}

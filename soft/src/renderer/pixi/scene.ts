import { Container, type Renderer } from "pixi.js";
import type { CharacterId } from "#/assets/characters";
import { createBackground } from "./background";
import { createParts } from "./parts";

// プレイ画面の描画全体。層を奥から順に重ねるだけ。画面への合わせ方は、それぞれの層が自分で持つ。
export async function createScene(renderer: Renderer, onTap: (part: CharacterId) => void) {
  const [background, parts] = await Promise.all([
    createBackground(renderer),
    createParts(renderer, onTap),
  ]);

  return {
    view: new Container({ children: [background, parts.view] }),
    hop: parts.hop,
    update: parts.update,
  };
}

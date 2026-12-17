import { Container, type Renderer } from "pixi.js";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createBackground } from "./background";
import { loadFont } from "./font";
import { createMessages } from "./message";
import { createParts } from "./parts";
import { createPenlights } from "./penlights";

// プレイ画面の描画全体。層を奥から順に重ねるだけ。画面への合わせ方は、それぞれの層が自分で持つ。
export async function createScene(renderer: Renderer, state: ReadonlyPlayState) {
  // 文字は書体が届いてから作る。先に作ると、代わりの書体で描いたまま残る。
  const [background, parts] = await Promise.all([
    createBackground(renderer),
    createParts(renderer, state),
    loadFont(),
  ]);

  return new Container({
    children: [
      background,
      createPenlights(renderer, state),
      parts,
      createMessages(renderer, state),
    ],
  });
}

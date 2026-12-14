import { Container, type Renderer } from "pixi.js";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createBackground } from "./background";
import { createMessages } from "./message";
import { createParts } from "./parts";

// プレイ画面の描画全体。層を奥から順に重ねるだけ。画面への合わせ方は、それぞれの層が自分で持つ。
export async function createScene(renderer: Renderer, state: ReadonlyPlayState) {
  const [background, parts] = await Promise.all([
    createBackground(renderer),
    createParts(renderer, state),
  ]);

  return new Container({ children: [background, parts, createMessages(renderer, state)] });
}

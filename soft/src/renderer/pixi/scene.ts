import { Container, type Renderer } from "pixi.js";
import { JUDGE_EFFECT, START_PROMPT } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createBackground } from "./background";
import { loadFont } from "./font";
import { createParts } from "./parts";
import { createStartPrompt } from "./start-prompt";

// プレイ画面の描画全体。層を奥から順に重ねるだけ。画面への合わせ方は、それぞれの層が自分で持つ。
export async function createScene(renderer: Renderer, state: ReadonlyPlayState) {
  const words = Object.values(JUDGE_EFFECT.grades).map((grade) => grade.word);
  await loadFont([START_PROMPT.text, ...words].join(""));
  const layers = await Promise.all([createBackground(renderer), createParts(renderer, state)]);

  return new Container({ children: [...layers, createStartPrompt(renderer, state)] });
}

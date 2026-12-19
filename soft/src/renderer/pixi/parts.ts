import { Container, type Renderer } from "pixi.js";
import { PART, PARTS, SCREEN, type Part } from "#/config";
import type { Song } from "#/score/chart";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createCharacter } from "./character";
import { createCombo } from "#/renderer/pixi/combo";
import { fitToScreen } from "./fit";
import { createJudgeEffect } from "./judge-effect";
import { createLane } from "./lane";
import { createReadyMark } from "./ready-mark";

// 合奏の 1 パート。レーン 1 本と、その下に立つキャラ 1 体の組。左上を原点に、パート 1 つぶんの幅で描く。
async function createPart(part: Part, state: ReadonlyPlayState, song: Song) {
  const lane = createLane(part, state, song);
  const readyMark = createReadyMark(part, state);
  const judgeEffect = createJudgeEffect(part, state);
  const character = await createCharacter(part, state);
  const combo = createCombo(part, state);

  // 準備の印はレセプターに重ねる。判定の演出は、落ちてくるノーツより手前に出す。
  return new Container({ children: [lane, readyMark, judgeEffect, character, combo] });
}

// 全パートの層。設計上の画面 (FullHD) の座標で組み、実際の画面には拡大縮小で合わせる。
export async function createParts(renderer: Renderer, state: ReadonlyPlayState, song: Song) {
  const parts = await Promise.all(PARTS.map((part) => createPart(part, state, song)));
  const view = new Container({ children: parts });

  // 左から等間隔に並べ、全体を設計上の画面の中央に寄せる。
  const lineUp = () => {
    const pitch = PART.width + PART.gap;
    const left = (SCREEN.width - (pitch * parts.length - PART.gap)) / 2;
    for (const [index, part] of parts.entries()) {
      part.x = left + pitch * index;
    }
  };

  lineUp();
  fitToScreen(view, renderer);

  return view;
}

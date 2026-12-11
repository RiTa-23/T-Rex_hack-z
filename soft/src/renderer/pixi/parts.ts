import { Container, type Renderer } from "pixi.js";
import { PART, PARTS, SCREEN, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createCharacter } from "./character";
import { createJudgeEffect } from "./judge-effect";
import { createLane } from "./lane";

// 合奏の 1 パート。レーン 1 本と、その下に立つキャラ 1 体の組。左上を原点に、パート 1 つぶんの幅で描く。
async function createPart(part: Part, state: ReadonlyPlayState) {
  const lane = createLane(part, state);
  const judgeEffect = createJudgeEffect(part, state);
  const character = await createCharacter(part, state);

  // 判定の演出は、落ちてくるノーツより手前に出す。
  return new Container({ children: [lane, judgeEffect, character] });
}

// 全パートの層。設計上の画面 (FullHD) の座標で組み、実際の画面には拡大縮小で合わせる。
export async function createParts(renderer: Renderer, state: ReadonlyPlayState) {
  const parts = await Promise.all(PARTS.map((part) => createPart(part, state)));
  const view = new Container({ children: parts });

  // 左から等間隔に並べ、全体を設計上の画面の中央に寄せる。
  const lineUp = () => {
    const pitch = PART.width + PART.gap;
    const left = (SCREEN.width - (pitch * parts.length - PART.gap)) / 2;
    for (const [index, part] of parts.entries()) {
      part.x = left + pitch * index;
    }
  };

  // 実際の画面に縦がぴったり収まるように拡大縮小し、横は中央に置く。
  const fit = () => {
    const { width, height } = renderer.screen;
    const scale = height / SCREEN.height;
    view.scale.set(scale);
    view.x = (width - SCREEN.width * scale) / 2;
  };

  lineUp();
  fit();
  renderer.on("resize", fit);
  view.on("destroyed", () => renderer.off("resize", fit));

  return view;
}

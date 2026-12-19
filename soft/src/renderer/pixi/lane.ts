import { Container, Graphics } from "pixi.js";
import { COLORS, LANE, OUTLINE_WIDTH, PART, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { barTimes, type Song } from "#/score/chart";
import { createNotes, noteY } from "./notes";

const HEIGHT = LANE.bottom - LANE.top;

// 上から落ちてくる式の縦レーン。帯と、その下端のレセプターと、落ちてくるノーツ。
// 左上を原点に、パート 1 つぶんの幅で描く。
export function createLane(part: Part, state: ReadonlyPlayState, song: Song) {
  const notes = createNotes(part, state);
  const lines = createBarLines(state, song);
  const mask = createNotesMask();
  const moving = new Container({ children: [lines, notes] });
  moving.mask = mask;

  // ノーツはレセプターの上を通る。
  return new Container({
    children: [createTrack(part.color), createReceptor(part.color), mask, moving],
  });
}

function createTrack(color: number) {
  return new Graphics()
    .roundRect(0, LANE.top, PART.width, HEIGHT, PART.width / 2)
    .fill({ color, alpha: LANE.alpha })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
}

function createReceptor(color: number) {
  const { y, radius, ringRadius, ringWidth } = LANE.receptor;
  const receptor = new Graphics()
    .circle(0, 0, radius)
    .fill({ color: COLORS.paper })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH })
    .circle(0, 0, ringRadius)
    .stroke({ color, width: ringWidth });
  receptor.position.set(PART.width / 2, y);
  return receptor;
}

// ノーツを帯の内側だけに見せる型。帯の輪郭線にかぶらないよう、線の内側ぶん小さくする。
function createNotesMask() {
  const inset = OUTLINE_WIDTH / 2;
  return new Graphics()
    .roundRect(
      inset,
      LANE.top + inset,
      PART.width - inset * 2,
      HEIGHT - inset * 2,
      PART.width / 2 - inset,
    )
    .fill({ color: 0xffffff });
}

// 小節線はノーツと同じ位置の計算を使い、ノーツの後ろに控えめに描く。
function createBarLines(state: ReadonlyPlayState, song: Song) {
  const view = new Graphics();
  const times = barTimes(song);
  view.onRender = () => {
    view.clear();
    const playing = state.phases.entries.find((entry) => entry.value === "playing");
    if (!playing) return;
    for (const time of times) {
      const y = noteY(playing.time + time - state.now);
      if (y < LANE.top || y > LANE.bottom) continue;
      // 生成りのふちを付け、背景の五線やどの色のレーンの上でも見分けられるようにする。
      view
        .moveTo(16, y)
        .lineTo(PART.width - 16, y)
        .stroke({ color: COLORS.paper, alpha: 0.9, width: 10, cap: "round" })
        .moveTo(16, y)
        .lineTo(PART.width - 16, y)
        .stroke({ color: COLORS.ink, alpha: 0.65, width: 4, cap: "round" });
    }
  };
  return view;
}

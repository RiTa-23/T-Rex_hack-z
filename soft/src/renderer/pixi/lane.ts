import { Container, Graphics } from "pixi.js";
import { COLORS, LANE, OUTLINE_WIDTH, PART, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store";
import { createNotes } from "./notes";

const HEIGHT = LANE.bottom - LANE.top;

// 上から落ちてくる式の縦レーン。帯と、その下端のレセプターと、落ちてくるノーツ。
// 左上を原点に、パート 1 つぶんの幅で描く。
export function createLane(part: Part, state: ReadonlyPlayState) {
  const notes = createNotes(part, state);
  const mask = createNotesMask();
  notes.mask = mask;

  // ノーツはレセプターの上を通る。
  return new Container({ children: [createTrack(part.color), mask, notes] });
}

function createTrack(color: number) {
  const centerX = PART.width / 2;
  const { y, radius, ringRadius, ringWidth } = LANE.receptor;

  return new Graphics()
    .roundRect(0, LANE.top, PART.width, HEIGHT, PART.width / 2)
    .fill({ color, alpha: LANE.alpha })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH })
    .circle(centerX, y, radius)
    .fill({ color: COLORS.paper })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH })
    .circle(centerX, y, ringRadius)
    .stroke({ color, width: ringWidth });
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

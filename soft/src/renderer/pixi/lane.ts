import { Container, Graphics, GraphicsContext } from "pixi.js";
import { COLORS, LANE, PART, PARTS, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { handCircle } from "./hand-draw";
import { createJudgeEffect } from "./judge-effect";
import { createNotes } from "./notes";
import { createRibbon } from "./ribbon";

// 上から落ちてくる式の縦レーン。絵本の上に浮いた、しおりのひも。
// ひもと影、両端の縫い目、下端のレセプター、判定の演出、落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
export function createLane(part: Part, state: ReadonlyPlayState) {
  // ノーツは、レセプターと判定の演出の上を通る。
  return new Container({
    children: [
      createRibbon(part.ribbon),
      createStitches(part.note),
      createReceptor(part),
      createJudgeEffect(part, state),
      createNotes(part, state),
    ],
  });
}

function createStitches(color: number) {
  const { inset, length, gap, width, alpha } = LANE.stitch;
  const stitches = new Graphics();
  // 燕尾の切れ込みにかからない高さで止める。
  const end = LANE.bottom - LANE.notch;
  for (const x of [inset, PART.width - inset]) {
    for (let y = end - length; y > LANE.hangFrom; y -= length + gap) {
      stitches.moveTo(x, y).lineTo(x, y + length);
    }
  }
  return stitches.stroke({ color, alpha, width, cap: "round" });
}

// 白い丸に、ペンでひと筆書きした色の輪。
function createReceptor(part: Part) {
  const { y, radius, ringRadius, ringWidth } = LANE.receptor;
  const seed = PARTS.indexOf(part);
  const shape = handCircle(new GraphicsContext(), radius, seed).fill({ color: COLORS.white });
  handCircle(shape, ringRadius, seed + 0.5).stroke({
    color: part.note,
    width: ringWidth,
    join: "round",
  });
  const receptor = new Graphics(shape);
  receptor.position.set(PART.width / 2, y);
  return receptor;
}

import { Container, Graphics } from "pixi.js";
import { COLORS, LANE, OUTLINE_WIDTH, PART } from "#/config";
import type { Timeline } from "#/timeline/timeline";
import { createNotes } from "./notes";

// 上から落ちてくる式の縦レーン。帯と、その下端のレセプターと、落ちてくるノーツ。
// 左上を原点に、パート 1 つぶんの幅で描く。
export function createLane(color: number, hits: Timeline<unknown>) {
  const centerX = PART.width / 2;
  const height = LANE.bottom - LANE.top;

  const createTrack = () => {
    const track = new Graphics()
      .roundRect(0, LANE.top, PART.width, height, PART.width / 2)
      .fill({ color, alpha: LANE.alpha })
      .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });

    const { y, radius, ringRadius, ringWidth } = LANE.receptor;
    track
      .circle(centerX, y, radius)
      .fill({ color: COLORS.paper })
      .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
    track.circle(centerX, y, ringRadius).stroke({ color, width: ringWidth });

    return track;
  };

  // ノーツを帯の内側だけに見せる型。帯の輪郭線にかぶらないよう、線の内側ぶん小さくする。
  const createNotesMask = () => {
    const inset = OUTLINE_WIDTH / 2;
    return new Graphics()
      .roundRect(
        inset,
        LANE.top + inset,
        PART.width - inset * 2,
        height - inset * 2,
        PART.width / 2 - inset,
      )
      .fill({ color: 0xffffff });
  };

  const notes = createNotes(color, hits);
  const mask = createNotesMask();
  notes.view.mask = mask;

  // ノーツはレセプターの上を通る。
  const view = new Container({ children: [createTrack(), mask, notes.view] });

  return { view, update: notes.update };
}

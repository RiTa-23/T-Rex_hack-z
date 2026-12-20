import { Container, Graphics, GraphicsContext } from "pixi.js";
import { COLORS, LANE, PART, PARTS, type Part } from "#/config";
import { latestPhaseOf } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { beatMs, type Song } from "#/score/chart";
import { handCircle } from "./hand-draw";
import { createJudgeEffect } from "./judge-effect";
import { createNotes, NOTE_SPEED } from "./notes";
import { createPool, type IPoolItem } from "./pool";
import { createRibbon, traceRibbon } from "./ribbon";

// 上から落ちてくる式の縦レーン。絵本の上に浮いた、しおりのひも。
// ひもと影、縫い目、下端のレセプター、判定の演出、落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
export function createLane(part: Part, state: ReadonlyPlayState, song: Song) {
  // 落ちてくるノーツは、レセプターと判定の演出の上を通る。
  return new Container({
    children: [
      createRibbon(part.ribbon),
      createSeams(part, state, song),
      createReceptor(part),
      createJudgeEffect(part, state),
      createNotes(part, state),
    ],
  });
}

// ひもの縫い目。両端の縫い目と、小節と拍の縫い目。どれもノーツと同じ速さで下へ流れ、ひもの形で切れる。
// 演奏の前と終わったあとは止まっている。
function createSeams(part: Part, state: ReadonlyPlayState, song: Song) {
  const mask = new Graphics(traceRibbon(new GraphicsContext()).fill({ color: 0xffffff }));
  const edges = createEdgeStitches(part.note);
  const marks = new Container({ alpha: LANE.bar.alpha });
  const shapes = { bar: createBarShape(part.note), beat: createBeatShape(part.note) };
  const takeBars = createPool((): IPoolItem => ({
    view: marks.addChild(new Graphics(shapes.bar)),
  }));
  const takeBeats = createPool((): IPoolItem => ({
    view: marks.addChild(new Graphics(shapes.beat)),
  }));

  const view = new Container({ children: [mask, edges, marks] });
  view.mask = mask;
  view.on("destroyed", () => Object.values(shapes).forEach((shape) => shape.destroy()));
  view.onRender = () => {
    const since = playedMs(state);
    edges.y = since === undefined ? 0 : (since * NOTE_SPEED) % STITCH_PITCH;
    const beats = since === undefined ? [] : beatsOnLane(since, song);
    const bars = beats.filter(({ index }) => index % 4 === 0);
    const others = beats.filter(({ index }) => index % 4 !== 0);
    for (const [index, { view: bar }] of takeBars(bars.length).entries()) bar.y = bars[index].y;
    for (const [index, { view: beat }] of takeBeats(others.length).entries()) {
      beat.y = others[index].y;
    }
  };
  return view;
}

// 演奏を始めてからのミリ秒。終わったあとは、終わった時刻で止める。演奏の前は undefined。
function playedMs({ now, phases }: ReadonlyPlayState) {
  const playing = latestPhaseOf(phases, "playing", now);
  if (!playing) return undefined;
  // 終わる時刻は、ゲームが始まったときにもう記録されている。
  const finished = phases.entries.find(
    (entry) => entry.value === "finished" && entry.time >= playing.time,
  );
  return Math.min(now, finished?.time ?? Infinity) - playing.time;
}

// いまひもの上にある拍。index は曲の頭から数えた拍、y は高さ。叩く時刻にレセプターの高さへ届く。
function beatsOnLane(since: number, song: Song) {
  const length = beatMs(song);
  const elapsed = since - song.firstBarMs;
  const first = Math.max(
    0,
    Math.ceil((elapsed - (LANE.bottom - LANE.receptor.y) / NOTE_SPEED) / length),
  );
  const last = Math.floor((elapsed + LANE.receptor.y / NOTE_SPEED) / length);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, offset) => {
    const index = first + offset;
    return { index, y: LANE.receptor.y - (index * length - elapsed) * NOTE_SPEED };
  });
}

const STITCH_PITCH = LANE.stitch.length + LANE.stitch.gap;

// 両端の縫い目。流しても切れ目が見えないよう、ひもより 1 目ぶん長く作る。
function createEdgeStitches(color: number) {
  const { inset, length, width, alpha } = LANE.stitch;
  const stitches = new Graphics();
  for (const x of [inset, PART.width - inset]) {
    for (let y = LANE.bottom; y > LANE.hangFrom; y -= STITCH_PITCH) {
      stitches.moveTo(x, y - length).lineTo(x, y);
    }
  }
  return stitches.stroke({ color, alpha, width, cap: "round" });
}

// 小節の縫い目。横の点線と、両端の玉。原点の高さに描く。
function createBarShape(color: number) {
  const { inset, width, length, gap, knot } = LANE.bar;
  const shape = new GraphicsContext();
  for (let x = inset; x + length <= PART.width - inset; x += length + gap) {
    shape.moveTo(x, 0).lineTo(x + length, 0);
  }
  shape.stroke({ color, width, cap: "round" });
  return createKnots(shape, color, knot);
}

function createBeatShape(color: number) {
  return createKnots(new GraphicsContext(), color, LANE.bar.beatKnot);
}

function createKnots(shape: GraphicsContext, color: number, radius: number) {
  const { inset } = LANE.stitch;
  return shape
    .circle(inset, 0, radius)
    .circle(PART.width - inset, 0, radius)
    .fill({ color });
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

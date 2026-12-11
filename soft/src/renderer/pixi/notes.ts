import { Container, Graphics, GraphicsContext } from "pixi.js";
import { APPROACH_MS, COLORS, LANE, NOTE, OUTLINE_WIDTH, PART, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store";

// 落ちる速さ (px/ms)。レーンの上端からレセプターまでを、ちょうど APPROACH_MS で進む。
const SPEED = (LANE.receptor.y - LANE.top) / APPROACH_MS;

// レーンを落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
// 描かれるたびに state を読んで、自分のパートの譜面のうち今見えるぶんを並べ直す。
//
// いつ現れるかは時間で決まる (叩く時刻の APPROACH_MS 前)。どこにいるかは、叩く時刻までの残り時間に
// SPEED をかけて、レセプターからの距離にする。叩く時刻を過ぎたら NOTE.fadeOutMs で消える。
export function createNotes(part: Part, state: ReadonlyPlayState) {
  const view = new Container();
  const takeNotes = createNotePool(view, createNoteShape(part.color));

  view.onRender = () => {
    const times = noteTimesInView(state, part);
    for (const [index, note] of takeNotes(times.length).entries()) {
      applyFall(note, times[index] - state.now);
    }
  };

  return view;
}

// 形はどのノーツも同じなので、1 つを使い回す。
function createNoteShape(color: number) {
  return new GraphicsContext()
    .circle(0, 0, NOTE.radius)
    .fill({ color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
}

// 毎フレーム作り直さないよう、一度作ったノーツを取っておいて使い回す。
// 返す関数は、count 個のノーツを見える状態で返し、残りは隠す。
function createNotePool(view: Container, shape: GraphicsContext) {
  const pool: Graphics[] = [];
  view.on("destroyed", () => shape.destroy());

  return (count: number) => {
    while (pool.length < count) {
      pool.push(view.addChild(new Graphics(shape)));
    }
    for (const [index, note] of pool.entries()) {
      note.visible = index < count;
    }
    return pool.slice(0, count);
  };
}

// このパートの譜面のうち、いまレーンに出ているノーツの叩く時刻。
function noteTimesInView({ now, score }: ReadonlyPlayState, part: Part): number[] {
  return score
    .between(now - NOTE.fadeOutMs, now + APPROACH_MS)
    .filter((note) => note.value === part.id)
    .map((note) => note.time);
}

// ノーツを、叩く時刻まで残り remainingMs のときの姿にする。過ぎていたら負。
function applyFall(note: Graphics, remainingMs: number) {
  const fadeIn = (APPROACH_MS - remainingMs) / NOTE.fadeInMs;
  const fadeOut = 1 + remainingMs / NOTE.fadeOutMs;
  note.position.set(PART.width / 2, LANE.receptor.y - remainingMs * SPEED);
  note.alpha = Math.min(1, fadeIn, fadeOut);
}

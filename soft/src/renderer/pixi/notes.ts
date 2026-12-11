import { Container, Graphics, GraphicsContext } from "pixi.js";
import { APPROACH_MS, COLORS, LANE, NOTE, OUTLINE_WIDTH, PART, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store";

// レーンを落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
// 描かれるたびに state を読んで、自分のパートの譜面のうち今見えるぶんを並べ直す。
export function createNotes(part: Part, state: ReadonlyPlayState) {
  const container = new Container();
  const takeNotes = createNotePool(container, createNoteShape(part.color));

  container.onRender = () => {
    const times = noteTimesInView(state, part);
    for (const [index, note] of takeNotes(times.length).entries()) {
      const remainingMs = times[index] - state.now;
      note.y = noteY(remainingMs);
      note.alpha = noteAlpha(remainingMs);
    }
  };

  return container;
}

// 毎フレーム作り直さないよう、一度作ったノーツを取っておいて使い回す。
// 返す関数は、count 個のノーツを見える状態で返し、残りは隠す。
function createNotePool(parent: Container, shape: GraphicsContext) {
  const pool: Graphics[] = [];
  parent.on("destroyed", () => shape.destroy());

  const createNote = () => {
    const note = new Graphics(shape);
    note.x = PART.width / 2;
    return parent.addChild(note);
  };

  return (count: number) => {
    while (pool.length < count) {
      pool.push(createNote());
    }
    for (const [index, note] of pool.entries()) {
      note.visible = index < count;
    }
    return pool.slice(0, count);
  };
}

function createNoteShape(color: number) {
  return new GraphicsContext()
    .circle(0, 0, NOTE.radius)
    .fill({ color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
}

// このパートの譜面のうち、いまレーンに出ているノーツの叩く時刻。
// 叩く時刻の APPROACH_MS 前に現れ、過ぎてから NOTE.fadeOutMs で消える。
function noteTimesInView({ now, score }: ReadonlyPlayState, part: Part): number[] {
  return score
    .between(now - NOTE.fadeOutMs, now + APPROACH_MS)
    .filter((note) => note.value === part.id)
    .map((note) => note.time);
}

// 落ちる速さ (px/ms)。レーンの上端からレセプターまでを、ちょうど APPROACH_MS で進む。
const SPEED = (LANE.receptor.y - LANE.top) / APPROACH_MS;

// remainingMs は叩く時刻までの残り時間で、過ぎていたら負。0 のときレセプターの位置にいる。
function noteY(remainingMs: number) {
  return LANE.receptor.y - remainingMs * SPEED;
}

function noteAlpha(remainingMs: number) {
  const fadeIn = (APPROACH_MS - remainingMs) / NOTE.fadeInMs;
  const fadeOut = 1 + remainingMs / NOTE.fadeOutMs;
  return Math.min(1, fadeIn, fadeOut);
}

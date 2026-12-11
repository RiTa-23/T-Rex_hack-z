import { Container, Graphics, GraphicsContext } from "pixi.js";
import { APPROACH_MS, COLORS, LANE, NOTE, OUTLINE_WIDTH, PART, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";

// レーンを落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
// 描かれるたびに state を読んで、自分のパートのまだ判定されていないノーツのうち、今見えるぶんを並べ直す。
// 帯からはみ出すぶんは、レーンのマスクが隠す。
export function createNotes(part: Part, state: ReadonlyPlayState) {
  const view = new Container();
  const takeNotes = createNotePool(view, createNoteShape(part.color));

  view.onRender = () => {
    const notes = notesOnLane(state, part);
    const graphics = takeNotes(notes.length);
    for (const [index, note] of notes.entries()) {
      graphics[index].y = noteY(note.time - state.now);
    }
  };

  return view;
}

// 毎フレーム作り直さないよう、一度作ったノーツを取っておいて使い回す。
// 返す関数は、count 個のノーツを見える状態で返し、残りは隠す。
function createNotePool(view: Container, shape: GraphicsContext) {
  const pool: Graphics[] = [];
  view.on("destroyed", () => shape.destroy());

  const createNote = () => {
    const note = new Graphics(shape);
    note.x = PART.width / 2;
    return view.addChild(note);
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

// このパートのまだ判定されていないノーツのうち、いまレーンに出ているもの。
// 叩く時刻の APPROACH_MS 前に帯の上端から現れ、判定されて notes から抜けるまで落ち続ける。
function notesOnLane({ now, notes }: ReadonlyPlayState, part: Part) {
  return notes.between(-Infinity, now + APPROACH_MS).filter((note) => note.value === part.id);
}

// 落ちる速さ (px/ms)。レーンの上端からレセプターまでを、ちょうど APPROACH_MS で進む。
const SPEED = (LANE.receptor.y - LANE.top) / APPROACH_MS;

// remainingMs は叩く時刻までの残り時間で、過ぎていたら負。0 のときレセプターの位置にいる。
function noteY(remainingMs: number) {
  return LANE.receptor.y - remainingMs * SPEED;
}

import { Container, Graphics, GraphicsContext } from "pixi.js";
import { APPROACH_MS, COLORS, LANE, NOTE, OUTLINE_WIDTH, PART, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createPool, type IPoolItem } from "./pool";

// レーンを落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
// 描かれるたびに state を読んで、自分のパートのまだ判定されていないノーツのうち、今見えるぶんを並べ直す。
// 帯からはみ出すぶんは、レーンのマスクが隠す。
export function createNotes(part: Part, state: ReadonlyPlayState) {
  const view = new Container();
  const shape = createNoteShape(part.color);
  view.on("destroyed", () => shape.destroy());
  const takeNotes = createPool(() => addNote(view, shape));

  view.onRender = () => {
    const entries = notesOnLane(state, part);
    const notes = takeNotes(entries.length);
    for (const [index, entry] of entries.entries()) {
      notes[index].apply(entry.time - state.now);
    }
  };

  return view;
}

interface INote extends IPoolItem {
  /** 叩く時刻まで remainingMs のときの姿にする。過ぎていたら負。0 のときレセプターの位置にいる。 */
  apply: (remainingMs: number) => void;
}

function addNote(parent: Container, shape: GraphicsContext): INote {
  const view = parent.addChild(new Graphics(shape));
  view.x = PART.width / 2;

  return {
    view,
    apply: (remainingMs) => {
      view.y = noteY(remainingMs);
    },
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

export function noteY(remainingMs: number) {
  return LANE.receptor.y - remainingMs * SPEED;
}

import { Container, Graphics, GraphicsContext } from "pixi.js";
import { APPROACH_MS, COLORS, LANE, NOTE, PART, PARTS, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { handCircle } from "./hand-draw";
import { createPool, type IPoolItem } from "./pool";

// レーンを落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
// 描かれるたびに state を読んで、自分のパートのまだ判定されていないノーツのうち、今見えるぶんを並べ直す。
export function createNotes(part: Part, state: ReadonlyPlayState) {
  const view = new Container();
  const shape = createNoteShape(part);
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

// ペンでぐりっと塗った丸。輪郭線は付けず、ひもに落とす影で浮かせる。
function createNoteShape(part: Part) {
  const seed = PARTS.indexOf(part) + 10;
  const { y, alpha } = NOTE.shadow;
  const shape = handCircle(new GraphicsContext(), NOTE.radius, seed, y).fill({
    color: COLORS.ink,
    alpha,
  });
  return handCircle(shape, NOTE.radius, seed).fill({ color: part.note });
}

// このパートのまだ判定されていないノーツのうち、いまレーンに出ているもの。
// ひもの上の端から現れ、判定されて notes から抜けるまで落ち続ける。
function notesOnLane({ now, notes }: ReadonlyPlayState, part: Part) {
  return notes.between(-Infinity, now + LOOK_AHEAD_MS).filter((note) => note.value === part.id);
}

// 落ちる速さ (px/ms)。LANE.top からレセプターまでを、ちょうど APPROACH_MS で進む。
const SPEED = (LANE.receptor.y - LANE.top) / APPROACH_MS;

// ひもの上の端にいるノーツが、レセプターへ届くまでのミリ秒。
const LOOK_AHEAD_MS = (LANE.receptor.y - LANE.hangFrom + NOTE.radius) / SPEED;

function noteY(remainingMs: number) {
  return LANE.receptor.y - remainingMs * SPEED;
}

import { Container, Graphics, GraphicsContext } from "pixi.js";
import { APPROACH_MS, COLORS, JUDGE_WINDOW_MS, LANE, NOTE, PART, PARTS, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { handCircle } from "./hand-draw";
import { createPool, type IPoolItem } from "./pool";
import { traceRibbon } from "./ribbon";

/** 落ちる速さ (px/ms)。LANE.top からレセプターまでを、ちょうど APPROACH_MS で進む。 */
export const NOTE_SPEED = (LANE.receptor.y - LANE.top) / APPROACH_MS;

// レーンを落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
// 描かれるたびに state を読んで、自分のパートのノーツのうち、今見えるぶんを並べ直す。
// 叩かれないまま通り過ぎたノーツは、同じ速さのまま流れ続け、ひもの先でひもの形に切れて消える。
export function createNotes(part: Part, state: ReadonlyPlayState) {
  const mask = new Graphics(traceRibbon(new GraphicsContext()).fill({ color: 0xffffff }));
  const view = new Container({ children: [mask] });
  view.mask = mask;
  const shape = createNoteShape(part);
  view.on("destroyed", () => shape.destroy());
  const takeNotes = createPool(() => addNote(view, shape));

  view.onRender = () => {
    const ys = [
      ...notesOnLane(state, part).map((note) => noteY(note.time - state.now)),
      ...passedNotes(state, part),
    ];
    for (const [index, note] of takeNotes(ys.length).entries()) note.apply(ys[index]);
  };

  return view;
}

interface INote extends IPoolItem {
  apply: (y: number) => void;
}

function addNote(parent: Container, shape: GraphicsContext): INote {
  const view = parent.addChild(new Graphics(shape));
  view.x = PART.width / 2;

  return {
    view,
    apply: (y) => {
      view.y = y;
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

// ひもの上の端にいるノーツが、レセプターへ届くまでのミリ秒。
const LOOK_AHEAD_MS = (LANE.receptor.y - LANE.hangFrom + NOTE.radius) / NOTE_SPEED;

function noteY(remainingMs: number) {
  return LANE.receptor.y - remainingMs * NOTE_SPEED;
}

// 叩かれないまま通り過ぎたノーツのうち、まだひもの先を抜けきっていないものの高さ。
function passedNotes({ now, judges }: ReadonlyPlayState, part: Part) {
  return judges
    .between(now - PASS_MS, now)
    .filter(({ value }) => value.part === part.id && value.grade === "pass")
    .map((judge) => noteY(judge.time - JUDGE_WINDOW_MS.miss - now));
}

// 通り過ぎたと決まってから、ひもの先を抜けきるまでのミリ秒。
const PASS_MS = (LANE.bottom + NOTE.radius - LANE.receptor.y) / NOTE_SPEED;

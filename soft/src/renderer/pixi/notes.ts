import { Container, Graphics, GraphicsContext } from "pixi.js";
import { APPROACH_MS, COLORS, JUDGE_WINDOW_MS, LANE, NOTE, PART, PARTS, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { handCircle } from "./hand-draw";
import { createPool, type IPoolItem } from "./pool";

/** 落ちる速さ (px/ms)。LANE.top からレセプターまでを、ちょうど APPROACH_MS で進む。 */
export const NOTE_SPEED = (LANE.receptor.y - LANE.top) / APPROACH_MS;

// レーンを落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
// 描かれるたびに state を読んで、自分のパートのノーツのうち、今見えるぶんを並べ直す。
// onRibbon はひもの上に、spilled はひもの下に置く。
// 叩かれないまま通り過ぎたノーツは、ひもの先からまっすぐ落ち、ひもを離れたら spilled に移って消える。
export function createNotes(part: Part, state: ReadonlyPlayState) {
  const onRibbon = new Container();
  const spilled = new Container();
  const shape = createNoteShape(part);
  onRibbon.on("destroyed", () => shape.destroy());
  const takeNotes = createPool(() => addNote(onRibbon, shape));
  const takeLeaving = createPool(() => addNote(onRibbon, shape));
  const takeSpilled = createPool(() => addNote(spilled, shape));

  onRibbon.onRender = () => {
    const entries = notesOnLane(state, part);
    const notes = takeNotes(entries.length);
    for (const [index, entry] of entries.entries()) {
      notes[index].apply(noteY(entry.time - state.now), 1);
    }

    const passed = passedNotes(state, part);
    const leaving = passed.filter(({ y }) => y - NOTE.radius < LANE.bottom);
    const gone = passed.filter(({ y }) => y - NOTE.radius >= LANE.bottom);
    for (const [index, note] of takeLeaving(leaving.length).entries()) {
      note.apply(leaving[index].y, leaving[index].alpha);
    }
    for (const [index, note] of takeSpilled(gone.length).entries()) {
      note.apply(gone[index].y, gone[index].alpha);
    }
  };

  return { onRibbon, spilled };
}

interface INote extends IPoolItem {
  apply: (y: number, alpha: number) => void;
}

function addNote(parent: Container, shape: GraphicsContext): INote {
  const view = parent.addChild(new Graphics(shape));
  view.x = PART.width / 2;

  return {
    view,
    apply: (y, alpha) => {
      view.y = y;
      view.alpha = alpha;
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

/** ひもの先。燕尾の切れ込みのいちばん奥。ノーツの中心がここを過ぎると、落ち始める。 */
const TIP = LANE.bottom - LANE.notch;

// 叩かれないまま通り過ぎたノーツのうち、まだ消えきっていないもの。
// ひもの先までは同じ速さで進み、そこからは勢いをつけてまっすぐ落ちる。
function passedNotes({ now, judges }: ReadonlyPlayState, part: Part) {
  const { gravity, fade } = NOTE.spill;
  return judges
    .between(now - SPILL_MS, now)
    .filter(({ value }) => value.part === part.id && value.grade === "pass")
    .map((judge) => {
      const y = noteY(judge.time - JUDGE_WINDOW_MS.miss - now);
      if (y < TIP) return { y, alpha: 1 };
      const falling = (y - TIP) / NOTE_SPEED;
      const fallen = y + gravity * falling ** 2;
      return {
        y: fallen,
        alpha: Math.max(0, Math.min(1, (fade[1] - fallen) / (fade[1] - fade[0]))),
      };
    })
    .filter(({ alpha }) => alpha > 0);
}

// 通り過ぎたと決まってから、消えきるまでより長いミリ秒。
const SPILL_MS = 1500;

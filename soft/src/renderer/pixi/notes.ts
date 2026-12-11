import { Container, Graphics, GraphicsContext } from "pixi.js";
import { APPROACH_MS, COLORS, LANE, NOTE, OUTLINE_WIDTH, PART, type Part } from "#/config";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createPool, type IPoolItem } from "./pool";

// レーンを落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
// 描かれるたびに state を読んで、自分のパートのまだ取られていないノーツのうち、今見えるぶんを並べ直す。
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
      view.alpha = noteAlpha(remainingMs);
    },
  };
}

function createNoteShape(color: number) {
  return new GraphicsContext()
    .circle(0, 0, NOTE.radius)
    .fill({ color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
}

// このパートのまだ取られていないノーツのうち、いまレーンに出ているもの。
// 叩く時刻の APPROACH_MS 前に現れ、過ぎてから NOTE.fadeOutMs で消える。
function notesOnLane({ now, notes }: ReadonlyPlayState, part: Part) {
  return notes
    .between(now - NOTE.fadeOutMs, now + APPROACH_MS)
    .filter((note) => note.value === part.id);
}

// 落ちる速さ (px/ms)。レーンの上端からレセプターまでを、ちょうど APPROACH_MS で進む。
const SPEED = (LANE.receptor.y - LANE.top) / APPROACH_MS;

function noteY(remainingMs: number) {
  return LANE.receptor.y - remainingMs * SPEED;
}

function noteAlpha(remainingMs: number) {
  const fadeIn = (APPROACH_MS - remainingMs) / NOTE.fadeInMs;
  const fadeOut = 1 + remainingMs / NOTE.fadeOutMs;
  return Math.min(1, fadeIn, fadeOut);
}

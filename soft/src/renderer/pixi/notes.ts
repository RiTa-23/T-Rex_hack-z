import { Container, Graphics, GraphicsContext } from "pixi.js";
import {
  APPROACH_MS,
  COLORS,
  LANE,
  NOTE,
  NOTE_LINGER_MS,
  NOTE_SPEED,
  OUTLINE_WIDTH,
  PART,
  type Part,
} from "#/config";
import type { ReadonlyPlayState } from "#/play-store";

// レーンを落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
// 描かれるたびに state を読んで、自分のパートの譜面のうち今見えるぶんを並べ直す。
//
// いつ現れるかは時間で決まる (叩く時刻の APPROACH_MS 前)。どこにいるかは、叩く時刻までの残り時間に
// NOTE_SPEED をかけて、レセプターからの距離にする。いつ消えるかは位置で決まる
// (レセプターを過ぎると薄くなり始め、NOTE.fadeOutPx だけ進んだところで消える)。
export function createNotes(part: Part, state: ReadonlyPlayState) {
  const view = new Container();
  // 形はどのノーツも同じなので、1 つを使い回す。
  const shape = new GraphicsContext()
    .circle(0, 0, NOTE.radius)
    .fill({ color: part.color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
  // 足りなくなったら足し、余ったら隠して次のフレームで使い回す。
  const pool: Graphics[] = [];

  const noteAt = (index: number) => {
    if (!pool[index]) {
      pool[index] = new Graphics(shape);
      view.addChild(pool[index]);
    }
    return pool[index];
  };

  view.onRender = () => {
    const visible = visibleHitTimes(state, part);
    for (const [index, time] of visible.entries()) {
      placeNote(noteAt(index), time - state.now);
    }
    for (const note of pool.slice(visible.length)) {
      note.visible = false;
    }
  };
  view.on("destroyed", () => shape.destroy());

  return view;
}

function visibleHitTimes({ now, score }: ReadonlyPlayState, part: Part): number[] {
  return score
    .between(now - NOTE_LINGER_MS, now + APPROACH_MS)
    .filter((hit) => hit.value === part.id)
    .map((hit) => hit.time);
}

// remainingMs は叩く時刻までの残り時間。過ぎていたら負。
function placeNote(note: Graphics, remainingMs: number) {
  const y = LANE.receptor.y - remainingMs * NOTE_SPEED;
  const fadeIn = (APPROACH_MS - remainingMs) / NOTE.fadeInMs;
  const fadeOut = 1 - (y - LANE.receptor.y) / NOTE.fadeOutPx;
  note.visible = true;
  note.position.set(PART.width / 2, y);
  note.alpha = Math.max(0, Math.min(1, fadeIn, fadeOut));
}

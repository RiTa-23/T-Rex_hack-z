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
    .between(now - NOTE.fadeOutMs, now + APPROACH_MS)
    .filter((hit) => hit.value === part.id)
    .map((hit) => hit.time);
}

// remainingMs は叩く時刻までの残り時間。過ぎていたら負。
function placeNote(note: Graphics, remainingMs: number) {
  const fadeIn = (APPROACH_MS - remainingMs) / NOTE.fadeInMs;
  const fadeOut = 1 + remainingMs / NOTE.fadeOutMs;
  note.visible = true;
  note.position.set(PART.width / 2, LANE.receptor.y - remainingMs * SPEED);
  note.alpha = Math.min(1, fadeIn, fadeOut);
}

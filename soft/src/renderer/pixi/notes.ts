import { Container, Graphics, GraphicsContext } from "pixi.js";
import { APPROACH_MS, COLORS, LANE, NOTE, NOTE_SPEED, OUTLINE_WIDTH, PART } from "#/config";
import type { Timeline } from "#/timeline/timeline";

// レーンを落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
//
// いつ現れるかは時間で決まる (叩く時刻の APPROACH_MS 前)。どこにいるかは、叩く時刻までの残り時間に
// NOTE_SPEED をかけて、レセプターからの距離にする。いつ消えるかは位置で決まる
// (レセプターを過ぎると薄くなり始め、NOTE.fadeOutPx だけ進んだところで消える)。
// hits は叩く時刻の一覧。time は曲の頭を 0 としたミリ秒。
export function createNotes(color: number, hits: Timeline<unknown>) {
  const view = new Container();
  const centerX = PART.width / 2;
  // 形はどのノーツも同じなので、1 つを使い回す。
  const shape = new GraphicsContext()
    .circle(0, 0, NOTE.radius)
    .fill({ color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
  // 画面に出したことのあるノーツ。足りなくなったら足し、余ったら隠して次に使い回す。
  const pool: Graphics[] = [];

  // レセプターを過ぎてから、薄くなりきって消えるまでの時間。
  const pastMs = NOTE.fadeOutPx / NOTE_SPEED;

  const noteAt = (index: number) => {
    if (!pool[index]) {
      pool[index] = new Graphics(shape);
      view.addChild(pool[index]);
    }
    return pool[index];
  };

  /** now は曲の頭を 0 とした現在の時刻 (ミリ秒)。 */
  const update = (now: number) => {
    const visible = hits.between(now - pastMs, now + APPROACH_MS);

    for (const [index, { time }] of visible.entries()) {
      const remainingMs = time - now;
      const note = noteAt(index);
      note.visible = true;
      const y = LANE.receptor.y - remainingMs * NOTE_SPEED;
      const fadeIn = (APPROACH_MS - remainingMs) / NOTE.fadeInMs;
      const fadeOut = 1 - (y - LANE.receptor.y) / NOTE.fadeOutPx;
      note.position.set(centerX, y);
      note.alpha = Math.max(0, Math.min(1, fadeIn, fadeOut));
    }
    for (const note of pool.slice(visible.length)) {
      note.visible = false;
    }
  };

  view.on("destroyed", () => shape.destroy());

  return { view, update };
}

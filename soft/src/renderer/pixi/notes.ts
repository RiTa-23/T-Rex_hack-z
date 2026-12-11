import { Container, Graphics, GraphicsContext } from "pixi.js";
import { APPROACH_MS, COLORS, LANE, NOTE, NOTE_SPEED, OUTLINE_WIDTH, PART } from "#/config";
import type { LoopedHits } from "#/score/loop";

// レーンを落ちてくるノーツ。左上を原点に、パート 1 つぶんの幅で描く。
//
// いつ現れるかは時間で決まる (叩く時刻の APPROACH_MS 前)。どこにいるかは、叩く時刻までの残り時間に
// NOTE_SPEED をかけて、レセプターからの距離にする。いつ消えるかは位置で決まる
// (レセプターを過ぎると薄くなり始め、帯の下端で消える)。
export function createNotes(color: number, hits: LoopedHits) {
  const view = new Container();
  const centerX = PART.width / 2;
  // 形はどのノーツも同じなので、1 つを使い回す。
  const shape = new GraphicsContext()
    .circle(0, 0, NOTE.radius)
    .fill({ color })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
  // 画面に出したことのあるノーツ。足りなくなったら足し、余ったら隠して次に使い回す。
  const pool: Graphics[] = [];

  // レセプターから帯の下端までの距離。この間でノーツを薄くしていく。
  const fadeOutPx = LANE.bottom - LANE.receptor.y;
  // レセプターを過ぎてから、帯の下端で消えるまでの時間。
  const pastMs = fadeOutPx / NOTE_SPEED;

  const noteAt = (index: number) => {
    if (!pool[index]) {
      pool[index] = new Graphics(shape);
      view.addChild(pool[index]);
    }
    return pool[index];
  };

  /** now は曲の頭を 0 とした現在の時刻 (ミリ秒)。 */
  const update = (now: number) => {
    const times = hits.between(now - pastMs, now + APPROACH_MS);

    for (const [index, time] of times.entries()) {
      const remainingMs = time - now;
      const note = noteAt(index);
      note.visible = true;
      const y = LANE.receptor.y - remainingMs * NOTE_SPEED;
      const fadeIn = (APPROACH_MS - remainingMs) / NOTE.fadeInMs;
      const fadeOut = (LANE.bottom - y) / fadeOutPx;
      note.position.set(centerX, y);
      note.alpha = Math.max(0, Math.min(1, fadeIn, fadeOut));
    }
    for (const note of pool.slice(times.length)) {
      note.visible = false;
    }
  };

  view.on("destroyed", () => shape.destroy());

  return { view, update };
}

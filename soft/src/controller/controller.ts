import { Application } from "pixi.js";
import { createClock } from "#/clock/clock";
import { APPROACH_MS, COLORS, NOTE_LINGER_MS, type CharacterId } from "#/config";
import { createInput } from "#/input/input";
import { createScene } from "#/renderer/pixi/scene";
import { demoScore } from "#/score/demo";
import { Timeline } from "#/timeline/timeline";

export type Controller = {
  /** canvas を画面に出す。 */
  mount: (host: HTMLElement) => void;
  unmount: () => void;
};

// プレイ画面の制御。Application (canvas・ループ) はここが持ち、Scene には描くものだけを任せる。
// pixi.js はブラウザ専用なので、このモジュールは動的 import で読む。
// ここでは準備だけ行い、canvas を画面に出すのは mount。
export async function createController(host: HTMLElement): Promise<Controller> {
  const app = new Application();
  await app.init({
    resizeTo: host,
    background: COLORS.paper,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio,
  });
  const scene = await createScene(app.renderer);
  app.stage.addChild(scene.view);

  const clock = createClock();
  const score = createDemoScore();
  app.ticker.add(() => {
    // 最初のノーツもレーンの上端から落ちてくるよう、曲の頭を APPROACH_MS だけ後ろに置く。
    const now = clock.elapsed() - APPROACH_MS;
    // 現れてから消えるまでの間にあるノーツだけを、残り時間に直して描画へ渡す。
    const notes = score
      .between(now - NOTE_LINGER_MS, now + APPROACH_MS)
      .map((entry) => ({ part: entry.value, remainingMs: entry.time - now }));
    scene.update(notes);
  });

  // いまは叩かれた記録を Timeline に積むだけ。まだどこからも読んでいない。
  const input = createInput(clock);

  return {
    mount: (target) => target.appendChild(app.canvas),
    unmount: () => {
      input.stop();
      app.destroy(true, { children: true });
    },
  };
}

// 仮譜面 (秒) を、全パートをまとめたミリ秒の Timeline にする。1 周流したら終わり。
function createDemoScore(): Timeline<CharacterId> {
  const score = new Timeline<CharacterId>();
  for (const entries of Object.values(demoScore)) {
    score.add(entries.map((entry) => ({ ...entry, time: entry.time * 1000 })));
  }
  return score;
}

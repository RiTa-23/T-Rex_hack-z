import { Application } from "pixi.js";
import { createClock } from "#/clock/clock";
import { APPROACH_MS, COLORS, type CharacterId } from "#/config";
import { createInput } from "#/input/input";
import { createScene } from "#/renderer/pixi/scene";
import { demoScore, demoScoreDuration } from "#/score/demo";
import { createLoopedHits, type LoopedHits } from "#/score/loop";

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
  const scene = await createScene(app.renderer, createDemoHits());
  app.stage.addChild(scene.view);

  const clock = createClock();
  // 最初のノーツもレーンの上端から落ちてくるよう、曲の頭を APPROACH_MS だけ後ろに置く。
  app.ticker.add(() => scene.update(clock.elapsed() - APPROACH_MS));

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

// 仮譜面 (秒) を、ミリ秒でループする叩く時刻にする。
function createDemoHits(): Record<CharacterId, LoopedHits> {
  const toHits = (id: CharacterId) =>
    createLoopedHits(
      demoScore[id].map((entry) => entry.time * 1000),
      demoScoreDuration * 1000,
    );

  return {
    taiko: toHits("taiko"),
    handbell: toHits("handbell"),
    castanets: toHits("castanets"),
    triangle: toHits("triangle"),
  };
}

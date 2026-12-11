import { Application } from "pixi.js";
import { createClock } from "#/clock/clock";
import { APPROACH_MS, COLORS, type CharacterId } from "#/config";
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

// 仮譜面 (秒) を、ミリ秒の Timeline にする。1 周流したら終わり。
function createDemoHits(): Record<CharacterId, Timeline<CharacterId>> {
  const toTimeline = (id: CharacterId) => {
    const timeline = new Timeline<CharacterId>();
    timeline.add(demoScore[id].map((entry) => ({ ...entry, time: entry.time * 1000 })));
    return timeline;
  };

  return {
    taiko: toTimeline("taiko"),
    handbell: toTimeline("handbell"),
    castanets: toTimeline("castanets"),
    triangle: toTimeline("triangle"),
  };
}

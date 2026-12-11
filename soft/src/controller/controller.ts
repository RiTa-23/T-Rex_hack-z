import { Application } from "pixi.js";
import { createClock } from "#/clock/clock";
import { COLORS, type CharacterId } from "#/config";
import { createInput } from "#/input/input";
import { createScene } from "#/renderer/pixi/scene";
import { demoScore } from "#/score/demo";
import { Timeline } from "#/timeline/timeline";
import { createPlayStore } from "#/play-store";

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

  const clock = createClock();
  const input = createInput(clock);

  // demoScore は秒で書かれているので、ミリ秒に直して載せる。
  const score = new Timeline<CharacterId>();
  score.add(
    Object.values(demoScore).flatMap((entries) =>
      entries.map(({ time, value }) => ({ time: time * 1000, value })),
    ),
  );

  // 毎フレーム、描画の前に playStore の時刻を進める。描画側は state を読むだけ。
  const playStore = createPlayStore({ now: clock.elapsed(), hits: input.timeline, score });
  app.ticker.add(() => playStore.update(clock.elapsed()));
  app.stage.addChild(await createScene(app.renderer, playStore.state));

  return {
    mount: (target) => target.appendChild(app.canvas),
    unmount: () => {
      input.stop();
      app.destroy(true, { children: true });
    },
  };
}

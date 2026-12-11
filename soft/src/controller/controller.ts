import { Application, Text } from "pixi.js";
import { COLORS } from "#/config";
import { createClock } from "#/controller/clock";
import { createScene } from "#/renderer/scene";

export type Controller = {
  /** canvas を画面に出す。 */
  mount: (host: HTMLElement) => void;
  destroy: () => void;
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
  app.stage.addChild(await createScene(app.renderer));

  // グローバル時間。1 フレームに 1 回だけここで読み、使う側にはその値を渡す
  // (各所がそれぞれ読むと、同じフレームの中で時刻がずれる)。
  const clock = createClock();

  // 仮: 時間が進んでいることを確かめるための表示。使う相手ができたら消す。
  const debugTime = new Text({ style: { fill: COLORS.ink, fontSize: 24 } });
  debugTime.position.set(16, 12);
  app.stage.addChild(debugTime);

  app.ticker.add(() => {
    const time = clock.elapsed();
    debugTime.text = `${time.toFixed(2)} s`;
  });

  return {
    mount: (target) => target.appendChild(app.canvas),
    destroy: () => app.destroy(true, { children: true }),
  };
}

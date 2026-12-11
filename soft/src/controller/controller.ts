import { Application } from "pixi.js";
import { createClock } from "#/clock/clock";
import { COLORS } from "#/config";
import { createInput } from "#/input/input";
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

  const clock = createClock();
  // いまは叩かれた記録を Timeline に積むだけ。叩かれたときの反応はまだない。
  const input = createInput(clock, () => {});

  return {
    mount: (target) => target.appendChild(app.canvas),
    destroy: () => {
      input.destroy();
      app.destroy(true, { children: true });
    },
  };
}

import { Application } from "pixi.js";
import { createClock } from "#/clock/clock";
import { COLORS } from "#/config";
import { createInput } from "#/input/input";
import { createScene } from "#/renderer/scene";
import { createSound } from "#/renderer/sound";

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

  const clock = createClock();
  const sound = createSound();
  // 画面のタップも入力の 1 つとして Input に流す。
  const scene = await createScene(app.renderer, (part) => input.hit(part));
  // 叩かれたら、そのパートの音を鳴らしてキャラを跳ねさせる。
  const input = createInput(clock, (part, time) => {
    sound.play(part);
    scene.hop(part, time);
  });

  app.stage.addChild(scene.view);
  app.ticker.add(() => scene.update(clock.elapsed()));

  return {
    mount: (target) => target.appendChild(app.canvas),
    destroy: () => {
      input.destroy();
      sound.destroy();
      app.destroy(true, { children: true });
    },
  };
}

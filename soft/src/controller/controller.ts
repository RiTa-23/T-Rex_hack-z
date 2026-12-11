import { Application } from "pixi.js";
import { createClock } from "#/clock/clock";
import { COLORS } from "#/config";
import { createInput } from "#/input/input";
import { createScene } from "#/renderer/pixi/scene";
import { createSound } from "#/renderer/sound/sound";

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
  const input = createInput(clock);
  const sound = createSound();
  const scene = await createScene(app.renderer);
  app.stage.addChild(scene.view);

  // 叩かれた瞬間に、音を鳴らし、跳ねはじめた時刻を覚えさせる。
  input.subscribe((part, time) => {
    sound.play(part);
    scene.hop(part, time);
  });
  // 絵を動かすのは毎フレーム。跳ねはじめた時刻からの経過で、いまの姿にする。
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

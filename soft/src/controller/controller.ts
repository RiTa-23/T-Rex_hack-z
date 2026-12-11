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
  // 画面のタップも入力の 1 つとして Input に流す。
  const scene = await createScene(app.renderer, input.hit);
  app.stage.addChild(scene.view);

  // 音は叩かれた瞬間に鳴らす。描画のフレームを待つと、鳴るまでの時間が毎回ばらつく。
  input.subscribe((part) => sound.play(part));

  // 跳ねは描画なのでフレームに合わせる。前のフレームからいままでに叩かれた記録を Timeline から読む。
  let readUntil = clock.elapsed();
  app.ticker.add(() => {
    const now = clock.elapsed();
    for (const { time, value: part } of input.timeline.between(readUntil, now)) {
      scene.hop(part, time);
    }
    readUntil = now;
    scene.update(now);
  });

  return {
    mount: (target) => target.appendChild(app.canvas),
    destroy: () => {
      input.destroy();
      sound.destroy();
      app.destroy(true, { children: true });
    },
  };
}

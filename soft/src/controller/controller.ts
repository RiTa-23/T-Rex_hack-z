import { Application } from "pixi.js";
import { createClock } from "#/clock/clock";
import { COLORS } from "#/config";
import { createInput } from "#/input/input";
import { createScene } from "#/renderer/pixi/scene";
import { createSound } from "#/renderer/sound/sound";

/** 音のために Timeline を読みに行く間隔 (ミリ秒)。 */
const SOUND_INTERVAL = 4;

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
  const sound = createSound();

  const clock = createClock();
  const input = createInput(clock);

  // 前に読んだところから、いままでに叩かれた記録を読む。読む側ごとに 1 つ作る。
  const createReader = () => {
    let readUntil = clock.elapsed();
    return () => {
      const now = clock.elapsed();
      const hits = input.timeline.between(readUntil, now);
      readUntil = now;
      return hits;
    };
  };

  // 音は描画のフレームに合わせない。合わせると、叩いてから鳴るまでが最大 1 フレームばらつく。
  const readForSound = createReader();
  const soundTimer = setInterval(() => {
    for (const hit of readForSound()) sound.play(hit.value);
  }, SOUND_INTERVAL);

  const readForHop = createReader();
  app.ticker.add(() => {
    for (const hit of readForHop()) scene.hop(hit.value, hit.time);
    scene.update(clock.elapsed());
  });

  return {
    mount: (target) => target.appendChild(app.canvas),
    unmount: () => {
      clearInterval(soundTimer);
      input.stop();
      sound.destroy();
      app.destroy(true, { children: true });
    },
  };
}

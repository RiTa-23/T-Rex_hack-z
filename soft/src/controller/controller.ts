import { Application } from "pixi.js";
import { createClock } from "#/clock/clock";
import { COLORS } from "#/config";
import { createHitReaction } from "#/controller/hit-reaction";
import { createInput } from "#/input/input";
import { createScene } from "#/renderer/pixi/scene";
import { createSound } from "#/renderer/sound/sound";

/** 音のために叩かれた記録を見に行く間隔 (ミリ秒)。 */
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

  // 音は描画のフレームに合わせない。合わせると、叩いてから鳴るまでが最大 1 フレームばらつく。
  const soundReaction = createHitReaction(input.timeline);
  const soundTimer = setInterval(() => {
    for (const hit of soundReaction.newHits(clock.elapsed())) sound.play(hit.value);
  }, SOUND_INTERVAL);

  const hitReaction = createHitReaction(input.timeline);
  app.ticker.add(() => {
    const now = clock.elapsed();
    for (const hit of hitReaction.newHits(now)) scene.characters[hit.value].hop(hit.time);
    scene.update(now);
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

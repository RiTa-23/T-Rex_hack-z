import { Application } from "pixi.js";
import { createClock } from "#/clock/clock";
import { APPROACH_MS, COLORS } from "#/config";
import { judgeHit, judgePassed, type Judge } from "#/controller/judge";
import { createInput } from "#/input/input";
import { createScene } from "#/renderer/pixi/scene";
import { createSound } from "#/renderer/sound/sound";
import { createDemoScore } from "#/score/demo";
import { createPlayStore } from "#/play-store/play-store";
import { Timeline, toTimeline } from "#/timeline/timeline";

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

  // 最初のノーツもレーンの上端から落ちてくるよう、曲の頭を APPROACH_MS だけ後ろに置く。
  const score = createDemoScore(APPROACH_MS);
  const notes = toTimeline(score.entries);
  const judges = new Timeline<Judge>();

  const sound = createSound();
  input.onHit((part, time) => {
    // 最初の音が曲を始める合図。時計はそこから動き出すので、その音の時刻は 0 になる。
    clock.start();
    sound.play(part);
    judgeHit({ notes, judges }, part, time);
  });

  // 毎フレーム、描画の前に state を進める。描画側は state を読むだけ。
  const playStore = createPlayStore({
    now: clock.elapsed(),
    hits: input.timeline,
    score,
    notes,
    judges,
  });
  app.ticker.add(() => {
    const now = clock.elapsed();
    judgePassed({ notes, judges }, now);
    playStore.update(now);
  });
  app.stage.addChild(await createScene(app.renderer, playStore.state));

  return {
    mount: (target) => target.appendChild(app.canvas),
    unmount: () => {
      input.stop();
      sound.destroy();
      app.destroy(true, { children: true });
    },
  };
}

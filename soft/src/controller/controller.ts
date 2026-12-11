import { Application } from "pixi.js";
import { createClock } from "#/clock/clock";
import { APPROACH_MS, COLORS, type PartId } from "#/config";
import { judge, type Judge } from "#/controller/judge";
import { createInput } from "#/input/input";
import { createScene } from "#/renderer/pixi/scene";
import { createSound } from "#/renderer/sound/sound";
import { createDemoScore } from "#/score/demo";
import { createPlayStore } from "#/play-store";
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

  const clock = createClock();
  const input = createInput(clock);

  // 曲は最初の音が鳴るまで始まらない。それまで譜面は空。
  const score = new Timeline<PartId>();
  const notes = new Timeline<PartId>();
  const judges = new Timeline<Judge>();

  const startSong = (time: number) => {
    // 最初のノーツもレーンの上端から落ちてくるよう、曲の頭を APPROACH_MS だけ後ろに置く。
    const entries = [...createDemoScore(time + APPROACH_MS).entries];
    score.add(entries);
    notes.add(entries);
  };

  const sound = createSound();
  input.onHit((part, time) => {
    sound.play(part);
    if (score.entries.length === 0) startSong(time);
    else judge({ notes, judges }, part, time);
  });

  // 毎フレーム、描画の前に playStore の時刻を進める。描画側は state を読むだけ。
  const playStore = createPlayStore({
    now: clock.elapsed(),
    hits: input.timeline,
    score,
    notes,
    judges,
  });
  app.ticker.add(() => playStore.update(clock.elapsed()));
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

import { Application } from "pixi.js";
import { connectScreen } from "#/cheer/connect";
import type { CheerTally } from "#/cheer/protocol";
import { cheerUrl } from "#/cheer/room-name";
import { stageOf } from "#/cheer/stage";
import { createClock } from "#/clock/clock";
import { COLORS, CUE_LATE_MS, SONG_SELECT, type PartId } from "#/config";
import { canGoBack } from "#/controller/back";
import { cuesBetween } from "#/controller/cue";
import { judgeHit, judgePassed, type Judge } from "#/controller/judge";
import type { Phase } from "#/controller/phase";
import { isAllReady } from "#/controller/ready";
import { startGame } from "#/controller/start";
import { createInput } from "#/input/input";
import { createScene } from "#/renderer/pixi/scene";
import { createMusic } from "#/renderer/sound/music";
import { createSound } from "#/renderer/sound/sound";
import { createPlayStore } from "#/play-store/play-store";
import type { Song } from "#/score/chart";
import { Timeline } from "#/timeline/timeline";

export type Controller = {
  /** canvas を画面に出す。 */
  mount: (host: HTMLElement) => void;
  unmount: () => void;
};

// プレイ画面の制御。Application (canvas・ループ) はここが持ち、Scene には描くものだけを任せる。
// pixi.js はブラウザ専用なので、このモジュールは動的 import で読む。
// ここでは準備だけ行い、canvas を画面に出すのは mount。
// room は、会場の応援を受け取る部屋の名前。song は遊ぶ曲。
// onBack は、リザルトのあとに曲を選ぶ画面へ戻るときに呼ぶ。画面を移るのは呼んだ側に任せる。
export async function createController(
  host: HTMLElement,
  room: string,
  song: Song,
  onBack: () => void,
): Promise<Controller> {
  const app = new Application();
  // 曲は画面の初期化と並行して読み込み、遊び始めるまでに終わらせておく。
  const musicLoading = createMusic(song);
  await app.init({
    resizeTo: host,
    background: COLORS.paper,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio,
  });
  const music = await musicLoading;

  const clock = createClock();
  const input = createInput(clock);

  // 譜面はまだ入れない。全パートの準備ができたら startGame が入れる。
  const score = new Timeline<PartId>();
  const notes = new Timeline<PartId>();
  const judges = new Timeline<Judge>();
  const phases = new Timeline<Phase>();
  const cheers = new Timeline<CheerTally>();
  const hits = input.timeline;

  const sound = createSound();
  input.onHit((part, time) => {
    // 始まる前でも音は鳴らす。叩くと鳴ることが、そのまま遊び方の案内になる。
    sound.play(part);
    judgeHit({ notes, judges }, part, time);
    // 叩かれたパートは準備ができたとみなす。この打鍵で全パートがそろったら始める。
    // Input は記録してから知らせるので、いまの打鍵も hits に入っている。
    // 判定のあとに始めるので、始めるきっかけになった打鍵は判定されない。
    if (isAllReady({ hits, phases }, time)) startGame({ score, notes, phases }, time, song);
    // リザルトのあとは、曲を選ぶ画面と同じ「もどる」の楽器で戻る。
    if (part === SONG_SELECT.cancel && canGoBack(phases, time)) onBack();
  });
  // 楽器がないときは Escape で戻る。
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.code === "Escape" && canGoBack(phases, clock.elapsed())) onBack();
  };
  window.addEventListener("keydown", onKeyDown);

  // 毎フレーム、描画の前に state を進める。描画側は state を読むだけ。
  const playStore = createPlayStore({
    now: clock.elapsed(),
    hits,
    score,
    notes,
    judges,
    phases,
    cheers,
  });
  // つながらなくても、応援なしでそのまま遊べる。
  const cheer = connectScreen(room, (tally) => cheers.add({ time: clock.elapsed(), value: tally }));

  app.ticker.add(() => {
    const now = clock.elapsed();
    judgePassed({ notes, judges }, now);
    // タブが裏に回っていたあいだのぶんは、戻ったときにまとめて鳴らさない。
    const from = Math.max(playStore.state.now, now - CUE_LATE_MS);
    for (const cue of cuesBetween(phases, from, now)) sound.playCue(cue.value);
    music.update(phases, now);
    playStore.update(now);
    // スマホの演出をそろえるため、進み具合を伝える。送るかどうかは cheer が決める。
    cheer.report(stageOf(playStore.state, song));
  });
  app.stage.addChild(
    await createScene(app.renderer, playStore.state, cheerUrl(window.location.origin, room), song),
  );

  return {
    mount: (target) => target.appendChild(app.canvas),
    unmount: () => {
      input.stop();
      window.removeEventListener("keydown", onKeyDown);
      cheer.close();
      sound.destroy();
      music.destroy();
      app.destroy(true, { children: true });
    },
  };
}

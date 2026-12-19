import { Application } from "pixi.js";
import { connectScreen } from "#/cheer/connect";
import type { CheerTally } from "#/cheer/protocol";
import { cheerUrl } from "#/cheer/room-name";
import { stageOf } from "#/cheer/stage";
import { createClock } from "#/clock/clock";
import { COLORS, CUE_LATE_MS, SONG_SELECT, ULTRASONIC, type PartId } from "#/config";
import { canChooseResultAction } from "#/controller/back";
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
import { createBeacon } from "#/ultrasonic/beacon";

export type Controller = {
  /** canvas を画面に出す。 */
  mount: (host: HTMLElement) => void;
  unmount: () => void;
};

// プレイ画面の制御。Application (canvas・ループ) はここが持ち、Scene には描くものだけを任せる。
// pixi.js はブラウザ専用なので、このモジュールは動的 import で読む。
// ここでは準備だけ行い、canvas を画面に出すのは mount。
// room は、会場の応援を受け取る部屋の名前。song は遊ぶ曲。
// リザルトで選ばれた操作を呼び出し元に知らせ、画面の切り替えを任せる。
// ultrasonic なら超音波モード。部屋の名前を超音波で流し、曲と楽器の音は超音波の帯域を空けて鳴らす。
export async function createController(
  host: HTMLElement,
  room: string,
  song: Song,
  {
    onBack,
    onReplay,
    ultrasonic,
  }: { onBack: () => void; onReplay: () => void; ultrasonic: boolean },
): Promise<Controller> {
  const app = new Application();
  // 曲は画面の初期化と並行して読み込み、遊び始めるまでに終わらせておく。
  const musicLoading = createMusic(song, { lowpass: ultrasonic });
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

  const sound = createSound({ lowpass: ultrasonic });
  // 超音波は演奏中も止めずに流す。高い音の楽器を叩く予定のところ (譜面) にかかる記号だけ休む。
  const avoided = new Set<PartId>(ULTRASONIC.avoidNotes.parts);
  const beacon = ultrasonic
    ? createBeacon(room, {
        clock,
        busy: (from, to) => score.between(from, to).some(({ value }) => avoided.has(value)),
      })
    : undefined;
  let leavingResult = false;
  const chooseResultAction = (action: () => void, time: number) => {
    if (leavingResult || !canChooseResultAction(phases, time)) return;
    // 画面が切り替わるまでに続けて叩かれても、最初の操作だけを受け付ける。
    leavingResult = true;
    action();
  };

  input.onHit((part, time) => {
    // ブラウザは操作のあとでしか音を出せない。曲を選ぶ画面から来ていれば、もう出せる。
    beacon?.wake();
    // 始まる前でも音は鳴らす。叩くと鳴ることが、そのまま遊び方の案内になる。
    sound.play(part);
    judgeHit({ notes, judges }, part, time);
    // 叩かれたパートは準備ができたとみなす。この打鍵で全パートがそろったら始める。
    // Input は記録してから知らせるので、いまの打鍵も hits に入っている。
    // 判定のあとに始めるので、始めるきっかけになった打鍵は判定されない。
    if (isAllReady({ hits, phases }, time)) startGame({ score, notes, phases }, time, song);
    if (part === SONG_SELECT.decide) chooseResultAction(onReplay, time);
    if (part === SONG_SELECT.cancel) chooseResultAction(onBack, time);
  });
  // 曲を選ぶ画面と同じキーで、決定とキャンセルを受け付ける。
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.repeat) return;
    // フォーカス中のボタンは、Enter でそのボタン自身のクリックを発火する。
    if (event.code === "Enter" && !(event.target instanceof HTMLButtonElement)) {
      chooseResultAction(onReplay, clock.elapsed());
    }
    if (event.code === "Escape") chooseResultAction(onBack, clock.elapsed());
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
    // 超音波を流していれば、その区切りも伝える。スマホが、音が届くまでの遅れを測るのに使う。
    const stage = stageOf(playStore.state, song);
    const info = beacon?.info();
    cheer.report(info ? { ...stage, beacon: info } : stage);
  });
  const unmount = () => {
    input.stop();
    window.removeEventListener("keydown", onKeyDown);
    cheer.close();
    beacon?.destroy();
    sound.destroy();
    music.destroy();
    app.destroy(true, { children: true });
  };
  try {
    app.stage.addChild(
      await createScene(
        app.renderer,
        playStore.state,
        cheerUrl(window.location.origin, room, ultrasonic),
        song,
        {
          replay: () => chooseResultAction(onReplay, clock.elapsed()),
          back: () => chooseResultAction(onBack, clock.elapsed()),
        },
      ),
    );
  } catch (error) {
    // 画像などを読み込めずに作り終えられなかったら、呼んだ側は後片付けできないので、ここで止める。
    // 超音波やキーの受け付けが、画面を離れても残らないように。
    unmount();
    throw error;
  }

  return { mount: (target) => target.appendChild(app.canvas), unmount };
}

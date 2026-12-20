import { Application } from "pixi.js";
import { connectScreen } from "#/cheer/connect";
import type { JoinCodeSwitch } from "#/cheer/qr-mode";
import type { CheerTally } from "#/cheer/protocol";
import { cheerUrl } from "#/cheer/room-name";
import { stageOf } from "#/cheer/stage";
import { createClock } from "#/clock/clock";
import { COLORS, CUE_LATE_MS, SHEET_PRINT, ULTRASONIC, type PartId } from "#/config";
import { canGoBack, isAllBack } from "#/controller/back";
import { cuesBetween } from "#/controller/cue";
import { judgeHit, judgePassed, type HitGrade, type Judge } from "#/controller/judge";
import type { Phase } from "#/controller/phase";
import { latestPhaseOf, phaseAt } from "#/controller/phase";
import { isAllReady } from "#/controller/ready";
import { skipToResult, type ResultSkip } from "#/controller/skip";
import { startGame } from "#/controller/start";
import { createInput } from "#/input/input";
import { createScene } from "#/renderer/pixi/scene";
import { createMusic } from "#/renderer/sound/music";
import { createSound } from "#/renderer/sound/sound";
import { createPlayStore } from "#/play-store/play-store";
import type { Song } from "#/score/chart";
import { encodeRecord, recordOf } from "#/sheet-print/record";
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
// リザルトも同じ canvas に描く (renderer/pixi/result.ts)。onBack は、リザルトのあとに曲を選ぶ画面へ戻るときに呼ぶ。画面を移るのは呼んだ側に任せる。
// ultrasonic なら超音波モード。部屋の名前を超音波で流し、曲と楽器の音は超音波の帯域を空けて鳴らす。
// joinCode は、参加用の QR を出すかどうか。呼んだ側が書き換えれば、遊び直さずにその場で切り替わる。
// skip を渡すと、演奏を飛ばしてリザルトから始める。
export async function createController(
  host: HTMLElement,
  room: string,
  song: Song,
  onBack: () => void,
  ultrasonic = false,
  joinCode: JoinCodeSwitch = { shown: true },
  onJudge?: (part: PartId, grade: HitGrade) => void,
  skip?: ResultSkip,
): Promise<Controller> {
  const app = new Application();
  // 曲は画面の初期化と並行して読み込み、遊び始めるまでに終わらせておく。
  const musicLoading = createMusic(song, { lowpass: ultrasonic });
  const appLoading = app.init({
    resizeTo: host,
    background: COLORS.paper,
    antialias: true,
    autoDensity: true,
    resolution: window.devicePixelRatio,
  });
  const [appResult, musicResult] = await Promise.allSettled([appLoading, musicLoading]);
  if (appResult.status === "rejected") {
    if (musicResult.status === "fulfilled") musicResult.value.destroy();
    throw appResult.reason;
  }
  if (musicResult.status === "rejected") {
    app.destroy(true, { children: true });
    throw musicResult.reason;
  }
  const music = musicResult.value;

  // ボタンなどで表示領域だけの大きさが変わった場合も、canvas を合わせる。
  const resizeObserver = new ResizeObserver(() => app.queueResize());
  resizeObserver.observe(host);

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
  input.onHit((part, time) => {
    // ブラウザは操作のあとでしか音を出せない。曲を選ぶ画面から来ていれば、もう出せる。
    beacon?.wake();
    // 始まる前でも音は鳴らす。叩くと鳴ることが、そのまま遊び方の案内になる。
    // リザルトのあいだは鳴らさない。叩くのは、曲を選ぶ画面へ戻るときだけなので。
    if (phaseAt(phases, time) !== "result") sound.play(part);
    const grade = judgeHit({ notes, judges }, part, time);
    if (grade) onJudge?.(part, grade);
    // 叩かれたパートは準備ができたとみなす。この打鍵で全パートがそろったら始める。
    // Input は記録してから知らせるので、いまの打鍵も hits に入っている。
    // 判定のあとに始めるので、始めるきっかけになった打鍵は判定されない。
    if (isAllReady({ hits, phases }, time)) startGame({ score, notes, phases }, time, song);
    // リザルトのあとは、始めるときと同じく、全パートが叩いたら曲を選ぶ画面へ戻る。
    if (isAllBack({ hits, phases }, time)) onBack();
  });
  // 演奏した楽譜を、印刷する画面 (/sheet) で開く。別のタブで開くので、応援しているスマホはつながったままになる。
  const openSheet = async () => {
    const record = recordOf({ hits, phases, cheers }, song, clock.elapsed(), Date.now());
    if (record) window.open(`/sheet#${await encodeRecord(record)}`, "_blank");
  };
  // 楽器がないときは Escape で戻る。
  const onKeyDown = (event: KeyboardEvent) => {
    const now = clock.elapsed();
    if (event.code === "Escape" && canGoBack(phases, now)) onBack();
    // ブラウザの印刷 (⌘P) は横取りしない。
    const plain = !event.metaKey && !event.ctrlKey && !event.repeat;
    if (event.code === SHEET_PRINT.key && plain && latestPhaseOf(phases, "finished", now)) {
      void openSheet();
    }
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
    resizeObserver.disconnect();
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
        joinCode,
      ),
    );
  } catch (error) {
    // 画像などを読み込めずに作り終えられなかったら、呼んだ側は後片付けできないので、ここで止める。
    // 超音波やキーの受け付けが、画面を離れても残らないように。
    unmount();
    throw error;
  }

  if (skip) skipToResult({ score, judges, phases }, clock.elapsed(), song, skip);

  return { mount: (target) => target.appendChild(app.canvas), unmount };
}

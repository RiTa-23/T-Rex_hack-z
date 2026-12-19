import { useEffect, useRef, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { resetsPoints, swingPoints } from "#/cheer/cheer-points";
import { createCheerSound, type CheerSound } from "#/cheer/cheer-sound";
import { connectAudience } from "#/cheer/connect";
import {
  beatRatio,
  countdownIndex,
  followCuesBetween,
  followStage,
  gaugeNow,
  isPowered,
  phaseNow,
  type FollowedStage,
} from "#/cheer/follow";
import { canVibrate, coverWithSwitch, vibrate } from "#/cheer/haptics";
import { requestMotion, watchRotation } from "#/cheer/motion";
import { cleanName, type CheerBoard } from "#/cheer/protocol";
import { cssColor, GOLD, INK, PAPER, WHITE } from "#/colors";
import { PRIMARY } from "#/song-select/ui";
import { isInRhythm } from "#/cheer/rhythm";
import { readRoom, type RoomSearch } from "#/cheer/room-name";
import { createSwingDetector } from "#/cheer/swing";
import { keepAwake } from "#/cheer/wake-lock";
import {
  CHEER,
  CUE_LATE_MS,
  CHEER_METER,
  CHEER_POWER,
  COUNTDOWN,
  FONT_FAMILY,
  PARTS,
  TEAM_POINTS,
  ULTRASONIC,
  type Part,
} from "#/config";
import type { PhaseOrWaiting } from "#/controller/phase";
import { beatMs } from "#/score/chart";
import { DEFAULT_SONG } from "#/score/songs";
import { beatError, createAcousticDelay, isOnBeat } from "#/ultrasonic/delay";
import {
  createMicrophone,
  warmUpMicrophone,
  type Microphone,
  type MicrophoneListener,
  type MicrophoneWarmup,
} from "#/ultrasonic/microphone";
import {
  isUltrasonicOn,
  readUltrasonic,
  ultrasonicParam,
  type UltrasonicSearch,
} from "#/ultrasonic/mode";

export const Route = createFileRoute("/cheer")({
  component: Cheer,
  // /cheer?debug で開くと、センサーの値を画面に出す。実機で CHEER の数値を決めるときに使う。
  // ?ultrasonic=1 で超音波モード。部屋を音で探せるようにし、参加したら音で遅れを測る。
  validateSearch: (search): RoomSearch & { debug?: true } & UltrasonicSearch => ({
    ...readRoom(search),
    ...("debug" in search ? { debug: true } : {}),
    ...readUltrasonic(search),
  }),
});

const { vibrate: VIBRATE } = CHEER.feedback;

/** name は、ランキングに出す名前。microphone は、超音波モードで音の遅れを測るときのマイク。 */
type Started = { motion: boolean; sound: CheerSound; name: string; microphone?: Microphone };

// 観客がスマホで開く応援の画面。始めると画面全体がペンライトになる。
// ゲーム画面の進み具合に合わせて、カウントダウンや拍、おうえんパワーを、画面・音・振動で返す。
// リザルトのあともつながったままで、ゲーム画面が次の曲を始めたら、そのまま応援に戻る。
function Cheer() {
  const search = Route.useSearch();
  const ultrasonic = isUltrasonicOn(search);
  // 始めるまでは undefined。motion はセンサーを使えるか。
  const [started, setStarted] = useState<Started>();
  const [name, setName] = useState("");
  const ready = cleanName(name) !== "";

  // 前に入れた名前を入れておく。サーバーで描くときは読めないので、開いてから読む。
  useEffect(() => {
    setName((typed) => typed || (localStorage.getItem(CHEER.name.storageKey) ?? ""));
  }, []);

  const start = async () => {
    if (!ready) return;
    // iPhone のため、許可はほかの処理を挟まずに最初に求める。
    const asking = requestMotion();
    // 音も、ボタンを押した処理の中で用意しないと鳴らせない。マイクも同じ。
    const sound = createCheerSound();
    // 超音波モードなら、ゲーム画面の音が届くまでの遅れを測るためにマイクを使う。使えなくても応援はできる。
    const microphone = ultrasonic ? tryMicrophone() : undefined;
    const motion = await asking;
    const cleaned = cleanName(name);
    localStorage.setItem(CHEER.name.storageKey, cleaned);
    setStarted({ motion, sound, name: cleaned, microphone });
  };

  useEffect(
    () =>
      started
        ? () => {
            started.sound.close();
            started.microphone?.close();
          }
        : undefined,
    [started],
  );

  return (
    <div
      className="fixed inset-0 touch-none overflow-hidden text-center break-keep select-none"
      style={{
        backgroundColor: started ? INK : PAPER,
        color: INK,
        fontFamily: FONT_FAMILY,
      }}
    >
      {!search.room ? (
        // 部屋がわからないと、応援がどのゲーム画面にも届かない。
        <div className="flex h-full flex-col items-center justify-center gap-8 p-6">
          <h1 className="text-3xl leading-relaxed font-bold">
            ゲームがめんの QR を
            <br />
            よみとってね
          </h1>
          {ultrasonic && <SoundSearch debug={search.debug} />}
        </div>
      ) : !started ? (
        // 名前を入れてから参加する。名前は、ゲーム画面とスマホのランキングに出る。
        <form
          className="flex h-full flex-col items-center justify-center gap-6 p-6"
          onSubmit={(event) => {
            event.preventDefault();
            void start();
          }}
        >
          <h1 className="text-3xl leading-relaxed font-bold">
            スマホを ふって
            <br />
            おうえんしよう!
          </h1>
          <label className="flex w-full max-w-xs flex-col gap-2 text-lg font-bold">
            なまえ
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={CHEER.name.maxLength}
              placeholder="なまえを いれてね"
              autoComplete="nickname"
              enterKeyHint="go"
              className="w-full rounded-2xl border-4 px-4 py-3 text-center text-2xl"
              style={{ backgroundColor: WHITE, borderColor: INK }}
            />
            <span className="text-base font-normal">
              ランキングに でるよ ({CHEER.name.maxLength}もじまで)
            </span>
          </label>
          <Button disabled={!ready}>おうえんする</Button>
          <p className="text-lg">おとさないように しっかり もってね</p>
        </form>
      ) : (
        <Penlight {...started} room={search.room} debug={search.debug} />
      )}
    </div>
  );
}

type PenlightProps = Started & { room: string; debug?: boolean };

/** 画面の上に書くことばを決める、ゲーム画面の進み具合。absent はゲーム画面がつながっていない。 */
type View = {
  phase: PhaseOrWaiting | "absent";
  powered: boolean;
  /** カウントダウンで出していることばの番号。 */
  count: number | undefined;
  points: number;
};

function Penlight({ motion, sound, name, room, debug, microphone }: PenlightProps) {
  const lightRef = useRef<HTMLDivElement>(null);
  const beatRef = useRef<HTMLDivElement>(null);
  const gaugeRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const debugRef = useRef<HTMLParagraphElement>(null);
  const gainRef = useRef<HTMLSpanElement>(null);
  const swingRef = useRef<(time: number) => void>(undefined);
  const [inRhythm, setInRhythm] = useState(false);
  // 超音波で測った、会場の音がスマホに届くまでの遅れ。測れるまでは undefined。
  const [delayMs, setDelayMs] = useState<number>();
  // 拍の頭にも合わせて振れているか。遅れを測れたときだけ見る。
  const [onBeat, setOnBeat] = useState(false);
  // タップで応援してもらうか。センサーの値が来ているあいだは、握った指が触れても数えない。
  const [byTap, setByTap] = useState(!motion);
  const byTapRef = useRef(byTap);
  byTapRef.current = byTap;
  const [muted, setMuted] = useState(false);
  const [view, setView] = useState<View>();
  // ペンライトの色。ゲーム画面のペンライトと同じ色にするため、サーバーが決めたものを使う。届くまでは undefined。
  const [part, setPart] = useState<Part>();
  // この曲でためたおうえんポイントと、サーバーから届いたランキング。
  const [myPoints, setMyPoints] = useState(0);
  const [board, setBoard] = useState<CheerBoard>();

  useEffect(() => keepAwake(), []);
  useEffect(() => sound.setMuted(muted), [sound, muted]);

  // タップで応援するときは、指の下に見えないスイッチを敷いて、iPhone でもタップで震えるようにする。
  useEffect(() => {
    const surface = surfaceRef.current;
    return byTap && surface ? coverWithSwitch(surface) : undefined;
  }, [byTap]);

  useEffect(() => {
    let times: number[] = [];
    // ゲーム画面から届いた進み具合。届くまでと、ゲーム画面がいないあいだは null。
    let followed: FollowedStage | null = null;
    // 次のフレームで、きっかけを探し始める時刻を前の時刻より前にずらすとき。
    let catchUpFrom: number | undefined;
    // この曲で鳴らし終えたきっかけの番号。届き直して時刻がずれても、同じきっかけを 2 回鳴らさない。
    let played = new Set<number>();
    let points = 0;
    // 自分のおうえんポイント。振るとすぐ増やして見せ、サーバーには少しずつまとめて送る。
    let mine = 0;
    const setMine = (value: number) => {
      mine = value;
      setMyPoints(value);
      connection.report({ points: value });
    };
    // 届くまでと、つながらないときは、曲を指定しないときの曲の長さを使う。
    const beat = () => followed?.beatMs ?? beatMs(DEFAULT_SONG);
    // 超音波のチャープが聞こえた時刻と、ゲーム画面から届いた区切りの時刻を比べて、遅れを測る。
    const acoustic = createAcousticDelay();
    // 最後に振ったときの、拍の頭からのずれ。?debug で出す。
    let lastError: number | undefined;
    microphone?.listen({
      onChirp: (heardAt) => {
        if (!followed?.beacon) return;
        acoustic.add(heardAt, followed.beacon);
        const measured = acoustic.delayMs();
        if (measured !== undefined) setDelayMs(Math.round(measured));
      },
    });

    const connection = connectAudience(room, name, {
      onBoard: setBoard,
      onStage: (stage, receivedAt) => {
        // 次の曲を待ち始めたときと、始まったときに 0 に戻す。サーバーも同じときに戻す。
        if (resetsPoints(stage?.phase) && mine !== 0) setMine(0);
        // カウントダウンが始まったと届くのは、始まってから少しあと。最初の「3」の合図を取りこぼさないよう、
        // そのときだけ少しさかのぼって鳴らす。ほかの段階では、届く前にスマホの時計で鳴らしているのでさかのぼらない。
        if (stage?.phase === "countdown" && followed?.phase !== "countdown") {
          catchUpFrom = receivedAt - CUE_LATE_MS;
          played = new Set();
        }
        followed = stage && followStage(stage, receivedAt);
        points = stage?.points ?? points;
        // ゲーム画面が曲を選ぶ画面に戻ったあいだも、リザルトは次の曲が始まるまで出しておく。
        if (!stage) {
          setView((previous) =>
            previous?.phase === "result"
              ? previous
              : { phase: "absent", powered: false, count: undefined, points },
          );
        }
      },
      onPart: (next) => setPart(PARTS[next]),
    });
    let resting: ReturnType<typeof setTimeout> | undefined;

    const swing = (time: number) => {
      const { rest, fadeMs } = CHEER.light;
      lightRef.current?.animate([{ opacity: 1 }, { opacity: rest }], fadeMs);
      // 判定では 2 つ前の振りまで比べるので、見る数より 2 つ多く残す。
      times = [...times, time].slice(-(CHEER.rhythm.swings + 2));
      const matched = isInRhythm(times, beat());
      setInRhythm(matched);
      connection.report({ level: matched ? "rhythm" : "swing" });
      const now = performance.now();
      // 遅れを測れていれば、会場で聞こえている拍の頭にも合っているかを見る。
      const delay = acoustic.delayMs();
      lastError =
        followed && delay !== undefined && phaseNow(followed, now) === "playing"
          ? beatError(followed, time, delay)
          : undefined;
      const beatMatched = matched && isOnBeat(lastError, beat());
      setOnBeat(beatMatched);
      const gained = swingPoints({
        phase: followed ? phaseNow(followed, now) : undefined,
        matched,
        powered: followed ? isPowered(followed, now) : false,
        onBeat: beatMatched,
      });
      if (gained > 0) {
        setMine(Math.min(mine + gained, CHEER.points.max));
        showGain(gained);
      }
      sound.play(matched ? "rhythm" : "swing");
      // タップで応援しているときの iPhone は、敷いたスイッチが震えるので、重ねて震わせない。
      if (canVibrate() || !byTapRef.current) vibrate(matched ? VIBRATE.rhythm : VIBRATE.swing);
      clearTimeout(resting);
      resting = setTimeout(() => {
        times = [];
        setInRhythm(false);
        setOnBeat(false);
        connection.report({ level: "rest" });
      }, beat() * CHEER.rhythm.restBeats);
    };
    swingRef.current = swing;

    // 毎フレーム、進み具合をスマホの時計で進めて、演出を合わせる。
    let last = performance.now();
    let shown: { phase: PhaseOrWaiting; powered: boolean } | undefined;
    let frame = requestAnimationFrame(function update(now) {
      frame = requestAnimationFrame(update);
      const from = Math.min(last, catchUpFrom ?? last);
      catchUpFrom = undefined;
      last = now;
      const current = followed;
      if (!current) return;

      for (const { cue, step } of followCuesBetween(current, from, now)) {
        if (played.has(step)) continue;
        played.add(step);
        sound.play(cue);
        vibrate(VIBRATE[cue]);
      }
      const phase = phaseNow(current, now);
      const powered = isPowered(current, now);
      // 段階が進んだ瞬間だけ鳴らす。途中から参加した人には、すでに起きたことを鳴らさない。
      if (shown && powered && !shown.powered) {
        sound.play("power");
        vibrate(VIBRATE.power);
      }
      if (shown && phase === "finished" && shown.phase !== "finished") {
        sound.play("finish");
        vibrate(VIBRATE.finish);
      }
      shown = { phase, powered };
      setView((previous) => {
        const next = { phase, powered, count: countdownIndex(current, now), points };
        return previous && sameView(previous, next) ? previous : next;
      });

      // 拍の頭で広がって消える輪。曲のテンポに合わせて振る目安にする。
      const ratio = beatRatio(current, now);
      const pulse = ratio === undefined ? 0 : Math.max(0, 1 - ratio / CHEER.feedback.pulse);
      if (beatRef.current) {
        beatRef.current.style.opacity = String(pulse);
        beatRef.current.style.transform = `scale(${1.3 - 0.3 * pulse})`;
      }
      if (gaugeRef.current) {
        gaugeRef.current.style.width = `${gaugeNow(current, now) * 100}%`;
      }
    });

    // 増えたぶんを、ポイントの横に小さく浮かべて消す。
    function showGain(gained: number) {
      const gain = gainRef.current;
      if (!gain) return;
      gain.textContent = `+${gained}`;
      gain.animate(
        [
          { opacity: 1, transform: "translateY(0)" },
          { opacity: 0, transform: "translateY(-14px)" },
        ],
        { duration: 600, easing: "ease-out", fill: "forwards" },
      );
    }

    const stopWatching = motion ? watchMotion() : undefined;
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(resting);
      stopWatching?.();
      microphone?.listen({});
      connection.close();
    };

    function watchMotion() {
      const detect = createSwingDetector(swing);
      const waiting = setTimeout(() => setByTap(true), CHEER.sensorWaitMs);
      let fastest = 0;
      const stop = watchRotation((speed, time) => {
        clearTimeout(waiting);
        setByTap(false);
        detect(speed, time);
        if (!debugRef.current) return;
        fastest = Math.max(fastest, speed);
        const intervals = times.slice(1).map((time, index) => Math.round(time - times[index]));
        const sonic = microphone
          ? ` / おくれ ${acoustic.delayMs()?.toFixed(0) ?? "-"} / ずれ ${lastError?.toFixed(0) ?? "-"}`
          : "";
        debugRef.current.textContent = `はやさ ${Math.round(speed)} / さいだい ${Math.round(fastest)} / かんかく ${intervals.join(" ")}${sonic}`;
      });
      return () => {
        clearTimeout(waiting);
        stop();
      };
    }
  }, [motion, name, room, sound, microphone]);

  const counting = view?.count !== undefined;
  const showsGauge = view?.phase === "playing" || view?.phase === "finished";

  return (
    <div
      className="relative h-full"
      onPointerDown={(event) => {
        if (!byTap || (event.target as Element).closest("button")) return;
        swingRef.current?.(event.timeStamp);
      }}
    >
      <div
        ref={lightRef}
        className="absolute inset-0"
        style={{
          backgroundColor: part ? cssColor(part.color) : undefined,
          opacity: CHEER.light.rest,
        }}
      />
      {/* おうえんパワーが出ているあいだは、金色にまたたく。振ったときの光も見えるよう、少し透かす。 */}
      {view?.powered && (
        <div
          className="absolute inset-0 animate-pulse"
          style={{ backgroundColor: GOLD, opacity: 0.6 }}
        />
      )}
      <div ref={surfaceRef} className="absolute inset-0" />

      {/* 文字は、タップがうしろのスイッチに届くよう、ボタン以外は触れないようにする。 */}
      <div className="pointer-events-none relative flex h-full flex-col items-center justify-between gap-4 p-6">
        <div className="flex w-full items-start justify-between gap-3">
          <Tag>{headline(view)}</Tag>
          <button
            type="button"
            onClick={() => setMuted((value) => !value)}
            className="pointer-events-auto shrink-0 rounded-full border-4 px-4 py-2 text-lg font-bold"
            style={{ backgroundColor: PAPER, borderColor: INK }}
          >
            {muted ? "おと オフ" : "おと オン"}
          </button>
        </div>

        <div className="relative flex items-center justify-center">
          {/* 拍の目安の輪。光ってから広がって消える。 */}
          <div
            ref={beatRef}
            className="absolute size-72 rounded-full border-[12px]"
            style={{ borderColor: PAPER, opacity: 0 }}
          />
          {counting ? (
            <p
              key={view.count}
              className="relative text-8xl font-bold"
              style={{ color: PAPER, WebkitTextStroke: `4px ${INK}` }}
            >
              {COUNTDOWN.words[view.count ?? 0]}
            </p>
          ) : (
            <Tag size="large" aria-live="polite">
              {view?.powered
                ? "おうえんパワー! スコア 2ばい"
                : inRhythm
                  ? onBeat
                    ? ULTRASONIC.onBeat.label
                    : "いいリズム!"
                  : byTap
                    ? "きょくに あわせて タップしてね!"
                    : "きょくに あわせて ふってね!"}
            </Tag>
          )}
        </div>

        <div className="flex w-full flex-col items-center gap-3">
          {part && (
            // ゲーム画面の客席に出るペンライトのうち、どれが自分のものかわかるようにする。
            <p
              className="flex items-center gap-3 rounded-full px-5 py-2 text-lg font-bold"
              style={{ backgroundColor: PAPER }}
            >
              <span
                className="inline-block size-7 shrink-0 rounded-full border-4"
                style={{ backgroundColor: cssColor(part.color), borderColor: INK }}
              />
              がめんに おなじ いろの ペンライトが でるよ
            </p>
          )}
          {delayMs !== undefined && (
            // 超音波で遅れを測れたら、拍の頭に合わせて振るとポイントが増えることを知らせる。
            <p
              className="rounded-full px-4 py-1 text-base font-bold"
              style={{ backgroundColor: PAPER }}
            >
              おとで タイミングを あわせたよ ({delayMs}ms)
            </p>
          )}
          {debug && (
            <p
              ref={debugRef}
              className="rounded px-3 py-1 tabular-nums"
              style={{ backgroundColor: PAPER }}
            />
          )}
          {showsGauge && (
            <div
              className="flex w-full max-w-sm flex-col gap-2 rounded-3xl px-5 py-3"
              style={{ backgroundColor: PAPER }}
            >
              <p className="text-xl font-bold tabular-nums">
                {TEAM_POINTS.label} {view.points}
                {TEAM_POINTS.unit}
              </p>
              <div
                className="h-6 overflow-hidden rounded-full border-4"
                style={{ borderColor: INK }}
              >
                <div
                  ref={gaugeRef}
                  className="h-full"
                  style={{
                    width: 0,
                    backgroundColor: cssColor(
                      view.powered ? CHEER_POWER.color : CHEER_METER.gauge.color,
                    ),
                  }}
                />
              </div>
              <MyPoints points={myPoints} board={board} gainRef={gainRef} />
              <TopRanks board={board} />
            </div>
          )}
        </div>
      </div>

      {/* リザルトのあいだは、チームの点数を出す。次の曲が始まったら、ペンライトに戻る。 */}
      {view?.phase === "result" && (
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 [@media(min-height:640px)]:gap-6"
          style={{ backgroundColor: PAPER }}
        >
          <h1 className="text-4xl font-bold">おうえん ありがとう!</h1>
          <p className="text-2xl">{TEAM_POINTS.label}</p>
          <p className="text-6xl font-bold tabular-nums">
            {view.points}
            <span className="ml-2 text-2xl">{TEAM_POINTS.unit}</span>
          </p>
          <p className="text-xl font-bold tabular-nums">
            {name} の {CHEER.points.label}
            <br />
            <span className="text-4xl">{myPoints}</span>
            {CHEER.points.unit}
            {board && board.place !== null && ` (${board.place}い)`}
          </p>
          {board && board.top.length > 0 && (
            <div className="flex w-full flex-col items-center gap-1">
              <p className="text-lg font-bold">おうえん ランキング</p>
              <TopRanks board={board} size="large" />
            </div>
          )}
          <p className="text-lg">つぎの きょくが はじまったら また ふってね</p>
        </div>
      )}
    </div>
  );
}

// マイクを用意する。音の処理を始められない古いブラウザなどでは undefined (マイクなしで続ける)。
function tryMicrophone(
  listener?: MicrophoneListener,
  warmup?: MicrophoneWarmup,
): Microphone | undefined {
  try {
    return createMicrophone(listener, warmup);
  } catch (error) {
    console.warn("マイクを用意できませんでした。", error);
    return undefined;
  }
}

/** 音で部屋を探すようす。 */
type SearchState = "idle" | "listening" | "failed" | "denied";

// 超音波モードで、部屋の名前を音で探す。ゲーム画面のスピーカーから流れている超音波をマイクで聞き取り、読めたらその部屋に入る。
// 読めなければ QR を案内する。QR はいつでも使える。
function SoundSearch({ debug }: { debug?: boolean }) {
  const navigate = useNavigate();
  const [state, setState] = useState<SearchState>("idle");
  // 12 個の記号のうち、いくつ読めたか。聞いているあいだの手ごたえとして出す。
  const [heard, setHeard] = useState(0);
  // ?debug で出す、押してから何ミリ秒で各段階に進んだか。実機でどこに時間がかかっているかを見る。
  const [timing, setTiming] = useState<{ ready?: number; chirp?: number; room?: number }>({});
  const stopRef = useRef<() => void>(undefined);
  // 先に済ませておくマイクの準備。押したら使い、使ったら次の押下のために作り直す。
  const warmupRef = useRef<MicrophoneWarmup>(undefined);

  useEffect(() => {
    warmupRef.current = tryWarmUp();
    return () => {
      stopRef.current?.();
      warmupRef.current?.dispose();
      warmupRef.current = undefined;
    };
  }, []);

  const listen = () => {
    // 前の試みは止める。止めた試みのあとから来た知らせは、どれも画面を変えない。
    stopRef.current?.();
    let finished = false;
    const pressedAt = performance.now();
    const since = () => Math.round(performance.now() - pressedAt);
    setHeard(0);
    setTiming({});
    const warmup = warmupRef.current;
    warmupRef.current = undefined;
    const microphone = tryMicrophone(
      {
        onChirp: () => {
          if (!finished) setTiming((t) => (t.chirp === undefined ? { ...t, chirp: since() } : t));
        },
        onProgress: (count) => {
          if (!finished) setHeard(count);
        },
        onRoom: (room) => {
          if (finished) return;
          setTiming((t) => ({ ...t, room: since() }));
          stop();
          void navigate({
            to: "/cheer",
            search: { room, ...ultrasonicParam(true), ...(debug ? { debug: true as const } : {}) },
          });
        },
      },
      warmup,
    );
    if (!microphone) {
      setState("denied");
      return;
    }
    const giveUp = setTimeout(() => {
      if (finished) return;
      stop();
      setState("failed");
    }, ULTRASONIC.listen.giveUpMs);
    function stop() {
      finished = true;
      clearTimeout(giveUp);
      microphone?.close();
      // やり直すときのために、準備をもう一度先に済ませておく。
      warmupRef.current ??= tryWarmUp();
    }
    stopRef.current = stop;
    setState("listening");
    void microphone.ready.then((ok) => {
      if (finished) return;
      if (ok) {
        setTiming((t) => ({ ...t, ready: since() }));
        return;
      }
      stop();
      setState("denied");
    });
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-xl font-bold">または</p>
      {state === "listening" ? (
        <div className="flex w-64 flex-col items-center gap-3">
          <p className="animate-pulse text-2xl font-bold">
            {heard > 0 ? "きこえてきた!" : "きいているよ…"}
          </p>
          {/* 読めた記号の数。そろうと部屋に入る。 */}
          <div
            className="h-5 w-full overflow-hidden rounded-full border-4"
            style={{ borderColor: INK }}
          >
            <div
              className="h-full transition-[width] duration-150"
              style={{
                width: `${(heard / ULTRASONIC.symbols) * 100}%`,
                backgroundColor: cssColor(CHEER_METER.gauge.color),
              }}
            />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={listen}
          className="rounded-full border-4 px-10 py-5 text-2xl font-bold active:scale-95"
          style={PRIMARY}
        >
          おとで さがす
        </button>
      )}
      <p className="text-lg leading-relaxed">
        {state === "failed"
          ? "きこえなかったよ。QR を よみとってね"
          : state === "denied"
            ? "マイクが つかえないよ。QR を よみとってね"
            : "ゲームがめんの ちかくで おしてね"}
      </p>
      {debug && (
        <p className="rounded px-3 py-1 tabular-nums" style={{ backgroundColor: WHITE }}>
          マイク {timing.ready ?? "-"}ms / さいしょの くぎり {timing.chirp ?? "-"}ms / へや{" "}
          {timing.room ?? "-"}ms / きごう {heard}/{ULTRASONIC.symbols}
        </p>
      )}
    </div>
  );
}

// マイクの準備を先に済ませる。音の処理を用意できない古いブラウザなどでは undefined (押したときに用意する)。
function tryWarmUp(): MicrophoneWarmup | undefined {
  try {
    return warmUpMicrophone();
  } catch {
    return undefined;
  }
}

// 自分のおうえんポイントと順位。振るたびに増え、増えたぶんが gainRef の場所に浮かぶ。
function MyPoints({
  points,
  board,
  gainRef,
}: {
  points: number;
  board: CheerBoard | undefined;
  gainRef: React.RefObject<HTMLSpanElement | null>;
}) {
  return (
    // 幅の狭いスマホでは人数を省き、それでも入らなければ折り返す。
    <div className="flex flex-wrap items-baseline justify-between gap-x-2 font-bold tabular-nums">
      <span className="text-base">{CHEER.points.label}</span>
      <span className="relative ml-auto flex items-baseline gap-2">
        <span
          ref={gainRef}
          className="absolute -top-5 right-0 text-base"
          style={{ color: INK, opacity: 0 }}
        />
        {board && board.place !== null && (
          <span className="text-base">
            {board.place}い<span className="hidden min-[360px]:inline">/{board.of}にん</span>
          </span>
        )}
        <span className="text-2xl">{points}</span>
        <span className="text-base">{CHEER.points.unit}</span>
      </span>
    </div>
  );
}

// おうえんポイントの上位。自分の行は色を変える。
// 演奏中 (small) は、画面が低いスマホではほかの表示を優先して出さない。リザルト (large) では大きく出す。
function TopRanks({
  board,
  size = "small",
}: {
  board: CheerBoard | undefined;
  size?: "small" | "large";
}) {
  if (!board || board.top.length === 0) return null;
  const sizing =
    size === "small"
      ? "hidden border-t-2 pt-1 text-sm [@media(min-height:640px)]:flex"
      : "flex w-full max-w-xs text-lg";
  return (
    <ol className={`flex-col gap-0.5 tabular-nums ${sizing}`}>
      {board.top.map(({ name, points }, index) => (
        <li
          key={index}
          className="flex items-baseline gap-2 rounded-full px-2"
          // じぶんの行は、白い紙とこげ茶の枠で目立たせる。金色は 1 位とおうえんパワーのためにとっておく。
          style={
            index + 1 === board.place
              ? { backgroundColor: WHITE, boxShadow: `inset 0 0 0 2px ${INK}` }
              : undefined
          }
        >
          <span className="w-6 text-left font-bold">{index + 1}い</span>
          <span className="min-w-0 flex-1 truncate text-left">{name}</span>
          <span className="font-bold">
            {points}
            {CHEER.points.unit}
          </span>
        </li>
      ))}
    </ol>
  );
}

// 画面の上に出す、いまのようす。
function headline(view: View | undefined): string {
  switch (view?.phase) {
    case undefined:
      return "つないでいるよ…";
    case "absent":
      return "ゲームの がめんを まってるよ";
    case "waiting":
      return "もうすぐ はじまるよ! れんしゅうしてね";
    case "countdown":
      return "はじまるよ!";
    case "playing":
      return "えんそうちゅう!";
    case "finished":
    case "result":
      return "おしまい!";
  }
}

function sameView(a: View, b: View): boolean {
  return (
    a.phase === b.phase && a.powered === b.powered && a.count === b.count && a.points === b.points
  );
}

// 光の明るさが変わっても読めるよう、紙色の札に書く。
function Tag({
  children,
  size = "normal",
  ...props
}: {
  children: React.ReactNode;
  size?: "normal" | "large";
} & React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      {...props}
      className={`relative rounded-full px-6 py-3 font-bold ${size === "large" ? "px-8 py-4 text-3xl" : "text-lg"}`}
      style={{ backgroundColor: PAPER }}
    >
      {children}
    </p>
  );
}

// フォームを送るボタン。
function Button({ children, disabled }: { children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="rounded-full border-4 px-10 py-5 text-2xl font-bold active:scale-95 disabled:opacity-40"
      style={PRIMARY}
    >
      {children}
    </button>
  );
}

import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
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
import { isInRhythm } from "#/cheer/rhythm";
import { readRoom, type RoomSearch } from "#/cheer/room-name";
import { createSwingDetector } from "#/cheer/swing";
import { keepAwake } from "#/cheer/wake-lock";
import {
  CHEER,
  CUE_LATE_MS,
  CHEER_METER,
  CHEER_POWER,
  COLORS,
  COUNTDOWN,
  FONT_FAMILY,
  PARTS,
  TEAM_POINTS,
  type Part,
} from "#/config";
import type { PhaseOrWaiting } from "#/controller/phase";
import { beatMs } from "#/score/chart";
import { DEFAULT_SONG } from "#/score/songs";

export const Route = createFileRoute("/cheer")({
  component: Cheer,
  // /cheer?debug で開くと、センサーの値を画面に出す。実機で CHEER の数値を決めるときに使う。
  validateSearch: (search): RoomSearch & { debug?: true } => ({
    ...readRoom(search),
    ...("debug" in search ? { debug: true } : {}),
  }),
});

const INK = cssColor(COLORS.ink);
const PAPER = cssColor(COLORS.paper);
const GOLD = cssColor(CHEER_POWER.color);
const { vibrate: VIBRATE } = CHEER.feedback;

type Started = { motion: boolean; sound: CheerSound };

// 観客がスマホで開く応援の画面。始めると画面全体がペンライトになる。
// ゲーム画面の進み具合に合わせて、カウントダウンや拍、おうえんパワーを、画面・音・振動で返す。
// リザルトのあともつながったままで、ゲーム画面が次の曲を始めたら、そのまま応援に戻る。
function Cheer() {
  const search = Route.useSearch();
  // 始めるまでは undefined。motion はセンサーを使えるか。
  const [started, setStarted] = useState<Started>();

  const start = async () => {
    // iPhone のため、許可はほかの処理を挟まずに最初に求める。
    const asking = requestMotion();
    // 音も、ボタンを押した処理の中で用意しないと鳴らせない。
    const sound = createCheerSound();
    const motion = await asking;
    setStarted({ motion, sound });
  };

  useEffect(() => (started ? () => started.sound.close() : undefined), [started]);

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
        </div>
      ) : !started ? (
        <div className="flex h-full flex-col items-center justify-center gap-8 p-6">
          <h1 className="text-3xl leading-relaxed font-bold">
            スマホを ふって
            <br />
            おうえんしよう!
          </h1>
          <Button onClick={() => void start()}>おうえんする</Button>
          <p className="text-lg">おとさないように しっかり もってね</p>
        </div>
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

function Penlight({ motion, sound, room, debug }: PenlightProps) {
  const lightRef = useRef<HTMLDivElement>(null);
  const beatRef = useRef<HTMLDivElement>(null);
  const gaugeRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const debugRef = useRef<HTMLParagraphElement>(null);
  const swingRef = useRef<(time: number) => void>(undefined);
  const [inRhythm, setInRhythm] = useState(false);
  // タップで応援してもらうか。センサーの値が来ているあいだは、握った指が触れても数えない。
  const [byTap, setByTap] = useState(!motion);
  const byTapRef = useRef(byTap);
  byTapRef.current = byTap;
  const [muted, setMuted] = useState(false);
  const [view, setView] = useState<View>();
  // ペンライトの色。ゲーム画面のペンライトと同じ色にするため、サーバーが決めたものを使う。届くまでは undefined。
  const [part, setPart] = useState<Part>();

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
    // 届くまでと、つながらないときは、曲を指定しないときの曲の長さを使う。
    const beat = () => followed?.beatMs ?? beatMs(DEFAULT_SONG);

    const connection = connectAudience(room, {
      onStage: (stage, receivedAt) => {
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
      connection.report(matched ? "rhythm" : "swing");
      sound.play(matched ? "rhythm" : "swing");
      // タップで応援しているときの iPhone は、敷いたスイッチが震えるので、重ねて震わせない。
      if (canVibrate() || !byTapRef.current) vibrate(matched ? VIBRATE.rhythm : VIBRATE.swing);
      clearTimeout(resting);
      resting = setTimeout(() => {
        times = [];
        setInRhythm(false);
        connection.report("rest");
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

    const stopWatching = motion ? watchMotion() : undefined;
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(resting);
      stopWatching?.();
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
        debugRef.current.textContent = `はやさ ${Math.round(speed)} / さいだい ${Math.round(fastest)} / かんかく ${intervals.join(" ")}`;
      });
      return () => {
        clearTimeout(waiting);
        stop();
      };
    }
  }, [motion, room, sound]);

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
                  ? "いいリズム!"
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
            </div>
          )}
        </div>
      </div>

      {/* リザルトのあいだは、チームの点数を出す。次の曲が始まったら、ペンライトに戻る。 */}
      {view?.phase === "result" && (
        <div
          className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-6 p-6"
          style={{ backgroundColor: PAPER }}
        >
          <h1 className="text-4xl font-bold">おうえん ありがとう!</h1>
          <p className="text-2xl">{TEAM_POINTS.label}</p>
          <p className="text-6xl font-bold tabular-nums">
            {view.points}
            <span className="ml-2 text-2xl">{TEAM_POINTS.unit}</span>
          </p>
          <p className="text-lg">つぎの きょくが はじまったら また ふってね</p>
        </div>
      )}
    </div>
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

function Button({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-full border-4 border-current bg-[#f5d07a] px-10 py-5 text-2xl font-bold active:scale-95"
    >
      {children}
    </button>
  );
}

function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

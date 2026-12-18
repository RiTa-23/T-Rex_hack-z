import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { connectAudience } from "#/cheer/connect";
import { requestMotion, watchRotation } from "#/cheer/motion";
import { isInRhythm } from "#/cheer/rhythm";
import { readRoom, type RoomSearch } from "#/cheer/room-name";
import { createSwingDetector } from "#/cheer/swing";
import { keepAwake } from "#/cheer/wake-lock";
import { CHEER, COLORS, FONT_FAMILY, PARTS, type Part } from "#/config";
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

// 観客がスマホで開く応援の画面。始めると画面全体がペンライトになる。
function Cheer() {
  const search = Route.useSearch();
  // 始めるまでは undefined。motion はセンサーを使えるか。
  const [started, setStarted] = useState<{ motion: boolean }>();

  const start = async () => {
    // iPhone のため、許可はほかの処理を挟まずに最初に求める。
    const motion = await requestMotion();
    setStarted({ motion });
  };

  return (
    <div
      className="fixed inset-0 touch-none overflow-hidden text-center select-none"
      style={{ backgroundColor: started ? INK : PAPER, color: INK, fontFamily: FONT_FAMILY }}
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
      ) : started ? (
        <Penlight {...started} room={search.room} debug={search.debug} />
      ) : (
        <div className="flex h-full flex-col items-center justify-center gap-8 p-6">
          <h1 className="text-3xl leading-relaxed font-bold">
            スマホを ふって
            <br />
            おうえんしよう!
          </h1>
          <button
            type="button"
            onClick={() => void start()}
            className="rounded-full border-4 border-current bg-[#f5d07a] px-10 py-5 text-2xl font-bold active:scale-95"
          >
            おうえんする
          </button>
          <p className="text-lg">おとさないように しっかり もってね</p>
        </div>
      )}
    </div>
  );
}

type PenlightProps = { motion: boolean; room: string; debug?: boolean };

function Penlight({ motion, room, debug }: PenlightProps) {
  const lightRef = useRef<HTMLDivElement>(null);
  const debugRef = useRef<HTMLParagraphElement>(null);
  const swingRef = useRef<(time: number) => void>(undefined);
  const [inRhythm, setInRhythm] = useState(false);
  // タップで応援してもらうか。センサーの値が来ているあいだは、握った指が触れても数えない。
  const [byTap, setByTap] = useState(!motion);
  // ペンライトの色。ゲーム画面のペンライトと同じ色にするため、サーバーが決めたものを使う。届くまでは undefined。
  const [part, setPart] = useState<Part>();

  useEffect(() => keepAwake(), []);

  useEffect(() => {
    let times: number[] = [];
    // ゲーム画面から届くまでと、つながらないときは、曲を指定しないときの曲の長さを使う。
    let beat = beatMs(DEFAULT_SONG);
    const connection = connectAudience(room, {
      onBeat: (next) => {
        beat = next;
      },
      onPart: (next) => setPart(PARTS[next]),
    });
    let resting: ReturnType<typeof setTimeout> | undefined;

    const swing = (time: number) => {
      const { rest, fadeMs } = CHEER.light;
      lightRef.current?.animate([{ opacity: 1 }, { opacity: rest }], fadeMs);
      // 判定では 2 つ前の振りまで比べるので、見る数より 2 つ多く残す。
      times = [...times, time].slice(-(CHEER.rhythm.swings + 2));
      const matched = isInRhythm(times, beat);
      setInRhythm(matched);
      connection.report(matched ? "rhythm" : "swing");
      clearTimeout(resting);
      resting = setTimeout(() => {
        times = [];
        setInRhythm(false);
        connection.report("rest");
      }, beat * CHEER.rhythm.restBeats);
    };
    swingRef.current = swing;

    const stopWatching = motion ? watchMotion() : undefined;
    return () => {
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
  }, [motion, room]);

  return (
    <div
      className="relative h-full"
      onPointerDown={(event) => {
        if (byTap) swingRef.current?.(event.timeStamp);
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
      <div className="relative flex h-full flex-col items-center justify-center gap-6 p-6">
        {/* 光の明るさが変わっても読めるよう、紙色の札に書く。 */}
        <p
          className="rounded-full px-8 py-4 text-3xl font-bold"
          style={{ backgroundColor: PAPER }}
          aria-live="polite"
        >
          {inRhythm
            ? "いいリズム!"
            : byTap
              ? "きょくに あわせて タップしてね!"
              : "きょくに あわせて ふってね!"}
        </p>
        {part && (
          // ゲーム画面の客席に出るペンライトのうち、どれが自分のものかわかるようにする。
          <p
            className="flex items-center gap-3 rounded-full px-6 py-3 text-xl font-bold"
            style={{ backgroundColor: PAPER }}
          >
            <span
              className="inline-block h-8 w-8 rounded-full border-4 border-current"
              style={{ backgroundColor: cssColor(part.color) }}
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
      </div>
    </div>
  );
}

function cssColor(color: number): string {
  return `#${color.toString(16).padStart(6, "0")}`;
}

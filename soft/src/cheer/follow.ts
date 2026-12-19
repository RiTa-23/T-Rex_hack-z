import type { CheerStage } from "#/cheer/protocol";
import { CHEER_POWER, COUNTDOWN, COUNTDOWN_MS } from "#/config";
import type { PhaseOrWaiting } from "#/controller/phase";

// スマホで、ゲーム画面の進み具合を追いかける。
// 届いた進み具合を、スマホの時計 (performance.now と同じ軸) の時刻に置き直して覚え、
// あとはスマホの時計で進める。届くのを待たずに、カウントダウンや拍をゲーム画面とそろえて見せるため。

/** スマホの時計に置き直した、ゲーム画面の進み具合。 */
export type FollowedStage = {
  phase: PhaseOrWaiting;
  beatMs: number;
  /** 演奏が始まってから、曲の最初の小節の頭までのミリ秒。 */
  firstBarMs: number;
  /** 演奏が始まる時刻。始まるのを待っているあいだは null。 */
  playAt: number | null;
  /** 届いた時点のゲージ。おうえんパワーが出ているあいだは、powerUntil から求め直す。 */
  gauge: number;
  /** おうえんパワーが終わる時刻。出ていなければ null。 */
  powerUntil: number | null;
  points: number;
  /** 超音波のフレームの頭がスピーカーから出る時刻の 1 つと、その間隔。超音波モードでなければ null。 */
  beacon: { at: number; periodMs: number } | null;
};

/**
 * 効果音や振動を返すきっかけ。cue の count は「3、2、1」の 1 つずつ、start は「スタート!」。
 * step は 1 曲のなかで何番目のきっかけか。届き直して時刻がずれても、同じきっかけは同じ step になる。
 */
export type FollowCue = { cue: "count" | "start"; step: number };

// 届いた進み具合を、スマホの時計の時刻 now に置き直す。届くまでにかかった時間は、先に差し引いておく。
export function followStage(stage: CheerStage, now: number): FollowedStage {
  return {
    phase: stage.phase,
    beatMs: stage.beatMs,
    firstBarMs: stage.firstBarMs,
    playAt: stage.playInMs === null ? null : now + stage.playInMs,
    gauge: stage.gauge,
    powerUntil: stage.powerLeftMs === null ? null : now + stage.powerLeftMs,
    points: stage.points,
    beacon: stage.beacon
      ? { at: now + stage.beacon.nextInMs, periodMs: stage.beacon.periodMs }
      : null,
  };
}

// now の時点の段階。カウントダウンから演奏への切り替わりは、届くのを待たずに演奏が始まる時刻で進める。
export function phaseNow(stage: FollowedStage, now: number): PhaseOrWaiting {
  if (stage.phase === "countdown" && stage.playAt !== null && now >= stage.playAt) {
    return "playing";
  }
  return stage.phase;
}

/** now の時点でおうえんパワーが出ているか。 */
export function isPowered(stage: FollowedStage, now: number): boolean {
  return stage.powerUntil !== null && now < stage.powerUntil;
}

/** now の時点のゲージ。0 が空で 1 が満タン。おうえんパワーが出ているあいだは、残り時間として減っていく。 */
export function gaugeNow(stage: FollowedStage, now: number): number {
  if (stage.powerUntil === null) return stage.gauge;
  return Math.min(1, Math.max(0, (stage.powerUntil - now) / CHEER_POWER.durationMs));
}

// now の時点で、いまの拍のどこまで進んだか (0 から 1)。拍の頭で 0 になる。
// 曲の最初の小節より前と、演奏していないあいだは undefined。
export function beatRatio(stage: FollowedStage, now: number): number | undefined {
  if (stage.playAt === null || phaseNow(stage, now) !== "playing") return undefined;
  const since = now - (stage.playAt + stage.firstBarMs);
  if (since < 0) return undefined;
  return (since % stage.beatMs) / stage.beatMs;
}

// now の時点でカウントダウンに出していることばの番号。出していなければ undefined。
// ゲーム画面と同じく、最後のことばは演奏が始まってから 1 つぶん出す。
export function countdownIndex(stage: FollowedStage, now: number): number | undefined {
  if (stage.playAt === null) return undefined;
  const phase = phaseNow(stage, now);
  if (phase !== "countdown" && phase !== "playing") return undefined;
  const since = now - (stage.playAt - COUNTDOWN_MS);
  if (since < 0) return undefined;
  const index = Math.floor(since / COUNTDOWN.stepMs);
  return index < COUNTDOWN.words.length ? index : undefined;
}

// from より後ろで to までのきっかけ。毎フレーム、前のフレームの時刻から今の時刻までを渡せば、
// どれもちょうど 1 回ずつ返る。途中から参加したときは、参加する前のぶんは返らない。
// 進み具合が届き直すと時刻が少しずれ、同じきっかけがもう一度区間に入ることがある。鳴らしたかは step で覚えておく。
export function followCuesBetween(stage: FollowedStage, from: number, to: number): FollowCue[] {
  const { playAt } = stage;
  if (playAt === null) return [];
  const phase = phaseNow(stage, to);
  if (phase !== "countdown" && phase !== "playing") return [];
  const counts = COUNTDOWN.words.slice(0, -1).map((_, index) => ({
    time: playAt - COUNTDOWN_MS + COUNTDOWN.stepMs * index,
    cue: "count" as const,
  }));
  return [...counts, { time: playAt, cue: "start" as const }]
    .map(({ time, cue }, step) => ({ time, cue, step }))
    .filter(({ time }) => from < time && time <= to)
    .map(({ cue, step }) => ({ cue, step }));
}

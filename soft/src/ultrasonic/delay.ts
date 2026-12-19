import { ULTRASONIC } from "#/config";
import type { FollowedStage } from "#/cheer/follow";

export type AcousticDelay = {
  /**
   * チャープが聞こえた時刻 heardAt と、そのころゲーム画面のスピーカーからチャープが出たはずの時刻を比べる。
   * beaconAt はフレームの頭が出る時刻の 1 つ、periodMs はフレームの長さ。どれもスマホの時計。
   */
  add: (heardAt: number, beacon: { at: number; periodMs: number }) => void;
  /** 測った遅れ (ミリ秒)。まだ足りなければ undefined。 */
  delayMs: () => number | undefined;
};

// 会場の音がスマホに届くまでの遅れを、何回か測って見積もる。
// 遅れには、ゲーム画面の音の出口の遅れ・空気を伝わる時間 (1m で約 3ms)・スマホのマイクの遅れが入る。
// 時刻合わせの誤差や聞き違いで外れる回があるので、直近の中央値を使う。
export function createAcousticDelay(): AcousticDelay {
  let samples: number[] = [];
  const { min, max } = ULTRASONIC.delay.rangeMs;
  return {
    add: (heardAt, { at, periodMs }) => {
      if (!(periodMs > 0)) return;
      // チャープは periodMs ごとに出るので、どのフレームのものかは、いちばん近いものとみなす。
      let delay = (((heardAt - at) % periodMs) + periodMs) % periodMs;
      if (delay > periodMs / 2) delay -= periodMs;
      if (delay < min || delay > max) return;
      samples = [...samples, delay].slice(-ULTRASONIC.delay.samples);
    },
    delayMs: () => (samples.length < ULTRASONIC.delay.minSamples ? undefined : median(samples)),
  };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * 振った時刻 swingAt が、会場で聞こえている拍の頭から何ミリ秒ずれているか。前にずれていれば負。
 * 演奏中で、曲の最初の小節が始まってからでなければ undefined。delayMs は音で測った遅れ。
 */
export function beatError(
  stage: FollowedStage,
  swingAt: number,
  delayMs: number,
): number | undefined {
  if (stage.playAt === null) return undefined;
  const firstBeat = stage.playAt + stage.firstBarMs + delayMs + ULTRASONIC.onBeat.offsetMs;
  const since = swingAt - firstBeat;
  // 最初の拍のすぐ前に振った人も、最初の拍に合わせたとみなす。
  if (since < -stage.beatMs / 2) return undefined;
  const phase = ((since % stage.beatMs) + stage.beatMs) % stage.beatMs;
  return phase > stage.beatMs / 2 ? phase - stage.beatMs : phase;
}

/** 拍の頭に合っているか。 */
export function isOnBeat(errorMs: number | undefined, beatMs: number): boolean {
  return errorMs !== undefined && Math.abs(errorMs) <= beatMs * ULTRASONIC.onBeat.tolerance;
}

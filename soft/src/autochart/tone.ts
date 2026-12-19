import type { Audio } from "#/autochart/onset";
import { STEPS_PER_BAR, type Tone } from "#/score/chart";

// 曲の波形から、背景の波を描くための調子を測る。8 分音符ごとの音の大きさを出す。

/** wave に書く字のいちばん大きい値。36 進数の 1 桁で書く。 */
const LOUDEST = 35;

/** barCount は譜面の小節の数。bpm と firstBarMs は譜面と同じものを渡す。 */
export function measureTone(audio: Audio, bpm: number, firstBarMs: number, barCount: number): Tone {
  const stepMs = ((60_000 / bpm) * 4) / STEPS_PER_BAR;
  const levels = Array.from({ length: barCount * STEPS_PER_BAR }, (_, step) =>
    levelBetween(audio, firstBarMs + step * stepMs, firstBarMs + (step + 1) * stepMs),
  );
  const loudest = Math.max(...levels, Number.EPSILON);
  return {
    wave: levels.map((level) => Math.round((level / loudest) * LOUDEST).toString(36)).join(""),
  };
}

// fromMs から toMs までの音の大きさ。チャンネルを混ぜた波形の、二乗の平均の平方根。
// 対数で縮めない。縮めると、静かな出だしとサビの差がほとんど消える。
function levelBetween({ channels, sampleRate }: Audio, fromMs: number, toMs: number): number {
  const length = channels[0]?.length ?? 0;
  const from = Math.max(0, Math.round((fromMs / 1000) * sampleRate));
  const to = Math.min(length, Math.round((toMs / 1000) * sampleRate));
  if (to <= from) return 0;
  let sum = 0;
  for (let index = from; index < to; index++) {
    let mixed = 0;
    for (const channel of channels) mixed += channel[index];
    mixed /= channels.length;
    sum += mixed * mixed;
  }
  return Math.sqrt(sum / (to - from));
}

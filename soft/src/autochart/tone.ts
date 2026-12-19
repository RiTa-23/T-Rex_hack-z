import type { Audio, Onsets } from "#/autochart/onset";
import type { Tone } from "#/score/chart";

// 曲の波形から、背景の絵を選ぶための調子を測る。
// 音の大きさは小節ごとに、低い音と高い音の強さは曲全体で 1 つずつ出す。

/** loudness に書く数字のいちばん大きい値。 */
const LOUDEST = 9;

/** barCount は譜面の小節の数。bpm と firstBarMs は譜面と同じものを渡す。 */
export function measureTone(
  audio: Audio,
  { balance }: Onsets,
  bpm: number,
  firstBarMs: number,
  barCount: number,
): Tone {
  const barMs = (60_000 / bpm) * 4;
  const levels = Array.from({ length: barCount }, (_, bar) =>
    levelBetween(audio, firstBarMs + bar * barMs, firstBarMs + (bar + 1) * barMs),
  );
  const loudest = Math.max(...levels, Number.EPSILON);
  return {
    loudness: levels.map((level) => Math.round((level / loudest) * LOUDEST)).join(""),
    low: round(balance.low),
    high: round(balance.high),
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

/** 保存するときに桁をそろえる。小数 3 桁。 */
function round(value: number): number {
  return Math.round(value * 1000) / 1000;
}

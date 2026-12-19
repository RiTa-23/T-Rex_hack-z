import { assignParts, type Bars } from "#/autochart/assign";
import { detectOnsets, type Audio } from "#/autochart/onset";
import { estimateTempo, findFirstBar } from "#/autochart/tempo";
import { measureTone } from "#/autochart/tone";
import type { PartId } from "#/config";
import type { Section, Song, Tone } from "#/score/chart";

// 曲の波形から譜面を作る入り口。解析は DOM を使わないので、Web Worker の中でも Node のテストでも動く。
// テンポが途中で変わる曲と、4/4 拍子でない曲は対象外。

export type Analysis = {
  bpm: number;
  /** 曲の頭から、最初の小節の頭までのミリ秒。 */
  firstBarMs: number;
  /** パートごとの小節の並び。1 小節 8 文字。 */
  bars: Bars;
  /** 背景の絵を選ぶための、音の調子。 */
  tone: Tone;
};

/**
 * 解析のしくみの版。しくみを変えて譜面が変わるときは 1 つ上げる。
 * 端末に保存したじぶんの曲は、版が違えば解析し直す (src/my-songs/)。
 */
export const ANALYSIS_VERSION = 3;

/** 1 つの区切り (Section) に入れる小節の数。 */
const BARS_PER_SECTION = 8;

/** onProgress には、0 から 1 までの進み具合を渡す。 */
export function analyzeAudio(audio: Audio, onProgress?: (ratio: number) => void): Analysis {
  // 進み具合の割り振り。かかる時間はおおよそ、立ち上がり 6 割・テンポ 4 割で、振り分けはすぐ終わる。
  const onsets = detectOnsets(audio, (ratio) => onProgress?.(ratio * 0.6));
  const tempo = estimateTempo(onsets, (ratio) => onProgress?.(0.6 + ratio * 0.38));
  const firstBarMs = findFirstBar(onsets, tempo);
  const bars = assignParts(onsets, tempo.bpm, firstBarMs);
  const tone = measureTone(audio, onsets, tempo.bpm, firstBarMs, bars.taiko.length);
  onProgress?.(1);
  return { bpm: tempo.bpm, firstBarMs: Math.round(firstBarMs), bars, tone };
}

/** 解析の結果を Song にする。曲の名前やファイルの URL など、波形からは決まらないものは meta で渡す。 */
export function toSong(
  { bpm, firstBarMs, bars, tone }: Analysis,
  meta: Pick<Song, "id" | "title" | "artist" | "music" | "gain">,
): Song {
  const barCount = bars.taiko.length;
  const sections: Section[] = [];
  for (let from = 0; from < barCount; from += BARS_PER_SECTION) {
    const to = Math.min(barCount, from + BARS_PER_SECTION);
    sections.push({
      name: `${from + 1}〜${to} 小節`,
      bars: Object.fromEntries(
        Object.entries(bars).map(([part, lines]) => [part, lines.slice(from, to)]),
      ) as Record<PartId, string[]>,
    });
  }
  return { ...meta, bpm, firstBarMs, sections, tone };
}

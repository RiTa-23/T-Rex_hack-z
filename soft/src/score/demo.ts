import type { CharacterId } from "#/assets/characters";
import type { ITimelineEntry } from "#/timeline/timeline";

// 仮の固定譜面。4 人が 1 つずつ楽器を持つ合奏を想定した、オリジナルの 8 小節ループ。

export interface ScoreNote {
  // 音程のある楽器 (ハンドベル) だけが持つ。
  note?: string;
}

export type ScoreEntry = ITimelineEntry<ScoreNote>;

// 楽器ごとの音の並び。time は秒 (ループの頭が 0) で昇順。
// 配列はそのまま Timeline<ScoreNote> に add できる。
export type Score = Record<CharacterId, ScoreEntry[]>;

export const BPM = 120;
export const BEATS_PER_BAR = 4;

// 1 行が 1 小節。空白区切りのマスで小節を等分する (16 マスなら 16 分音符、8 マスなら 8 分音符)。
// "." は休み、"x" は叩く、それ以外 ("E5" など) はその音程で鳴らす。
const BARS: Record<CharacterId, readonly string[]> = {
  // 土台。ドン・ドン・ドドン・ドン。
  taiko: [
    "x . . . x . . . x . x . x . . .",
    "x . . . x . . . x . x x x . . .",
    "x . . . x . . . x . x . x . . .",
    "x . . . x . . . x x x x x . . .",
    "x . . . x . . . x . x . x . . .",
    "x . . . x . . . x . x x x . . .",
    "x . . . x . . . x . x . x . . .",
    "x . x . x . x . x x x x x . . .",
  ],
  // 主旋律。ドレミソラの明るい音だけを使う。
  handbell: [
    "E5 . G5 . C6 . . .",
    "A5 . G5 . E5 . . .",
    "D5 . E5 . G5 . A5 .",
    "G5 . . . D5 . G5 .",
    "E5 . G5 . C6 . . .",
    "A5 . C6 . D6 . . .",
    "C6 . A5 . G5 . D5 .",
    "C5 . . . C6 . . .",
  ],
  // 裏拍。太鼓のすき間を埋める。
  castanets: [
    ". x . x . x . x",
    ". x . x . x x x",
    ". x . x . x . x",
    ". x . x x x x .",
    ". x . x . x . x",
    ". x . x . x x x",
    ". x . x . x . x",
    ". x . x x x x .",
  ],
  // 合いの手。数は少なく、後半で増やす。
  triangle: [
    ". . . x",
    ". . . x",
    ". . . x",
    ". . x . . . x x",
    ". x . x",
    ". x . x",
    ". x . x",
    ". . x . x . . .",
  ],
};

export const BAR_COUNT = BARS.taiko.length;
export const TOTAL_BEATS = BAR_COUNT * BEATS_PER_BAR;

export function beatsToSeconds(beats: number, bpm: number = BPM): number {
  return (beats * 60) / bpm;
}

export const demoScoreDuration = beatsToSeconds(TOTAL_BEATS);

// 1 つの楽器の小節の並びを、time が秒の要素に直す。
function parse(bars: readonly string[]): ScoreEntry[] {
  return bars.flatMap((bar, barIndex) => {
    const cells = bar.trim().split(/\s+/);
    const step = BEATS_PER_BAR / cells.length;
    return cells.flatMap((cell, cellIndex): ScoreEntry[] => {
      if (cell === ".") return [];
      const time = beatsToSeconds(barIndex * BEATS_PER_BAR + cellIndex * step);
      return [{ time, value: cell === "x" ? {} : { note: cell } }];
    });
  });
}

export const demoScore: Score = {
  taiko: parse(BARS.taiko),
  handbell: parse(BARS.handbell),
  castanets: parse(BARS.castanets),
  triangle: parse(BARS.triangle),
};

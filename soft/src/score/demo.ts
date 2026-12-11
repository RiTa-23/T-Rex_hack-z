import type { PartId } from "#/config";
import { Timeline, type IReadonlyTimeline, type ITimelineEntry } from "#/timeline/timeline";

// 仮の固定譜面。4 人が 1 つずつ楽器を持つ合奏を想定した、オリジナルのループ。
// BPM 120・4/4 拍子・8 小節。1 拍 = 0.5 秒、1 小節 = 2 秒。

export type ScoreEntry = ITimelineEntry<PartId>;

// ループ 1 周の長さ (秒)。
export const demoScoreDuration = 16;

// 楽器ごとの、叩く時刻 (秒。ループの頭が 0) の昇順の並び。
const times: Record<PartId, number[]> = {
  // 土台。ドン・ドン・ドドン・ドン。
  taiko: [
    0, 0.5, 1, 1.25, 1.5, 2, 2.5, 3, 3.25, 3.375, 3.5, 4, 4.5, 5, 5.25, 5.5, 6, 6.5, 7, 7.125, 7.25,
    7.375, 7.5, 8, 8.5, 9, 9.25, 9.5, 10, 10.5, 11, 11.25, 11.375, 11.5, 12, 12.5, 13, 13.25, 13.5,
    14, 14.25, 14.5, 14.75, 15, 15.125, 15.25, 15.375, 15.5,
  ],
  // 太鼓の頭に重ねる、ゆったりした鐘。
  handbell: [
    0, 0.5, 1, 2, 2.5, 3, 4, 4.5, 5, 5.5, 6, 7, 7.5, 8, 8.5, 9, 10, 10.5, 11, 12, 12.5, 13, 13.5,
    14, 15,
  ],
  // 裏拍。太鼓のすき間を埋める。
  castanets: [
    0.25, 0.75, 1.25, 1.75, 2.25, 2.75, 3.25, 3.5, 3.75, 4.25, 4.75, 5.25, 5.75, 6.25, 6.75, 7,
    7.25, 7.5, 8.25, 8.75, 9.25, 9.75, 10.25, 10.75, 11.25, 11.5, 11.75, 12.25, 12.75, 13.25, 13.75,
    14.25, 14.75, 15, 15.25, 15.5,
  ],
  // 合いの手。数は少なく、後半で増やす。
  triangle: [1.5, 3.5, 5.5, 6.5, 7.5, 7.75, 8.5, 9.5, 10.5, 11.5, 12.5, 13.5, 14.5, 15],
};

const hits = (value: PartId): ScoreEntry[] => times[value].map((time) => ({ time, value }));

// 楽器ごとの音の並び。time の昇順。配列はそのまま Timeline<PartId> に add できる。
export const demoScore: Record<PartId, ScoreEntry[]> = {
  taiko: hits("taiko"),
  handbell: hits("handbell"),
  castanets: hits("castanets"),
  triangle: hits("triangle"),
};

// 全パートを 1 本にまとめた譜面。上の表は秒で書いてあるので、ここでミリ秒に直す。
// startMs は曲の頭の時刻。ここより前には何も鳴らない。
export function createDemoScore(startMs = 0): IReadonlyTimeline<PartId> {
  const score = new Timeline<PartId>();
  score.add(
    Object.values(demoScore).flatMap((entries) =>
      entries.map(({ time, value }) => ({ time: startMs + time * 1000, value })),
    ),
  );
  return score;
}

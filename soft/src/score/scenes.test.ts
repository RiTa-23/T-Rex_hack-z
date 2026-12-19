import { describe, expect, it } from "vite-plus/test";

import { BACKGROUND, type PartId } from "#/config";
import { repeat, type Section, type Song, type Tone } from "#/score/chart";
import { backdropOf, sceneAt } from "#/score/scenes";
import { shiningStar } from "#/score/shining-star";
import { SONGS } from "#/score/songs";

const QUIET = "x.......";
const BUSY = "x.x.x.x.";

// 全パートが同じ叩き方をする、bars 小節の Section。
function section(pattern: string, bars: number): Section {
  const lines = repeat(bars, [pattern]);
  return {
    name: "",
    bars: { taiko: lines, handbell: lines, castanets: lines, triangle: lines } as Record<
      PartId,
      string[]
    >,
  };
}

function songOf(sections: Section[], rest: Partial<Song> = {}): Song {
  return {
    id: "test",
    title: "",
    artist: "",
    music: "",
    gain: 1,
    bpm: 120,
    firstBarMs: 0,
    sections,
    ...rest,
  };
}

const tone = (rest: Partial<Tone>): Tone => ({ loudness: "", low: 1.4, high: 0.9, ...rest });

describe("場面の分け方", () => {
  it("短い曲は、場面が 1 つだけ", () => {
    expect(backdropOf(songOf([section(BUSY, 8)])).scenes).toEqual([
      { fromBar: 0, mood: { dense: true, loud: false } },
    ]);
  });

  it("叩き方が変わるところで場面を替え、叩く数の多い場面を dense にする", () => {
    // 1 つの Section の中で変わるので、Section の頭の点は効かない。
    const bars = [...repeat(10, [QUIET]), ...repeat(14, [BUSY])];
    const song = songOf([
      {
        name: "",
        bars: { taiko: bars, handbell: bars, castanets: bars, triangle: bars },
      },
    ]);
    expect(backdropOf(song).scenes).toEqual([
      { fromBar: 0, mood: { dense: false, loud: false } },
      { fromBar: 10, mood: { dense: true, loud: false } },
    ]);
  });

  it("音の大きい場面を loud にする", () => {
    const song = songOf([section(BUSY, 12), section(BUSY, 12)], {
      tone: tone({ loudness: "4".repeat(12) + "9".repeat(12) }),
    });
    expect(backdropOf(song).scenes.map(({ mood }) => mood.loud)).toEqual([false, true]);
  });

  it("叩き方が変わらない曲は、切りのよい小節で等分する", () => {
    const { scenes } = backdropOf(songOf([section(BUSY, 48)]));
    expect(scenes.map(({ fromBar }) => fromBar)).toEqual([0, 12, 24, 36]);
  });

  it.each(SONGS)("$title は、どの場面も等分したときの半分より短くならない", (song) => {
    const barCount = song.sections.reduce((sum, { bars }) => sum + bars.taiko.length, 0);
    const starts = backdropOf(song).scenes.map(({ fromBar }) => fromBar);
    const shortest = barCount / starts.length / 2;
    expect(starts[0]).toBe(0);
    for (const [index, from] of starts.entries()) {
      expect((starts[index + 1] ?? barCount) - from).toBeGreaterThanOrEqual(shortest);
    }
  });

  it("シャイニングスターは、A メロ・B メロ・サビの頭で場面が替わる", () => {
    expect(backdropOf(shiningStar).scenes.map(({ fromBar }) => fromBar)).toEqual([
      0, 12, 28, 36, 44,
    ]);
  });
});

describe("舞台の決め方", () => {
  const { fastBpm, seaLow, brightHigh } = BACKGROUND.stage;
  const stageOf = (rest: Partial<Song>) => backdropOf(songOf([section(BUSY, 8)], rest)).stage;

  it("速い曲は fast", () => {
    expect(stageOf({ bpm: fastBpm }).fast).toBe(true);
    expect(stageOf({ bpm: fastBpm - 1 }).fast).toBe(false);
  });

  it("低い音の強い曲は海、高い音の強い曲は昼", () => {
    expect(stageOf({ tone: tone({ low: seaLow, high: brightHigh }) })).toMatchObject({
      sea: true,
      bright: true,
    });
    expect(stageOf({ tone: tone({ low: seaLow - 0.01, high: brightHigh - 0.01 }) })).toMatchObject({
      sea: false,
      bright: false,
    });
  });

  it("音を測っていない曲は、昼の陸", () => {
    expect(stageOf({})).toMatchObject({ sea: false, bright: true });
  });
});

describe("いまの場面", () => {
  const backdrop = backdropOf(songOf([section(BUSY, 48)]));

  it("小節の位置から、何番目の場面かを返す", () => {
    expect(sceneAt(backdrop, 0)).toBe(0);
    expect(sceneAt(backdrop, 11.9)).toBe(0);
    expect(sceneAt(backdrop, 12)).toBe(1);
    expect(sceneAt(backdrop, 47)).toBe(3);
  });

  it("最初の小節より前は、最初の場面", () => {
    expect(sceneAt(backdrop, -2)).toBe(0);
  });
});

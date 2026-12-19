import { describe, expect, it } from "vite-plus/test";

import type { PartId } from "#/config";
import { repeat, type Section, type Song } from "#/score/chart";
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

describe("場面の分け方", () => {
  it("短い曲は、場面が 1 つだけ", () => {
    expect(backdropOf(songOf([section(BUSY, 8)])).scenes.map(({ fromBar }) => fromBar)).toEqual([
      0,
    ]);
  });

  it("叩き方が変わるところで場面を替える", () => {
    // 1 つの Section の中で変わるので、Section の頭の点は効かない。
    const bars = [...repeat(10, [QUIET]), ...repeat(14, [BUSY])];
    const song = songOf([
      {
        name: "",
        bars: { taiko: bars, handbell: bars, castanets: bars, triangle: bars },
      },
    ]);
    expect(backdropOf(song).scenes.map(({ fromBar }) => fromBar)).toEqual([0, 10]);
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

describe("場面の波", () => {
  // 1 小節目は 8 分音符ごとに上下し、2 小節目はいちばん大きいまま平ら。
  const song = songOf([section(BUSY, 2)], { tone: { wave: "0z0z0z0z" + "zzzzzzzz" } });
  const [scene] = backdropOf(song).scenes;

  it("場面のところの音の大きさを、0 から 1 で並べる", () => {
    expect(scene.wave).toEqual([0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
  });

  it("loud は、音の大きさの平均", () => {
    expect(scene.loud).toBe(0.75);
  });

  it("fine は、上がり下がりが入れ替わる割合", () => {
    expect(scene.fine).toBeCloseTo(6 / 14);
  });

  it("seed は、同じ波なら同じ値で、違う波なら違う値", () => {
    const seedOf = (wave: string) =>
      backdropOf(songOf([section(BUSY, 1)], { tone: { wave } })).scenes[0].seed;
    expect(seedOf("0z0z0z0z")).toBe(seedOf("0z0z0z0z"));
    expect(seedOf("0z0z0z0z")).not.toBe(seedOf("0z0z0z0y"));
  });

  it("場面ごとに、その場面のところだけを取る", () => {
    const long = songOf([section(BUSY, 12), section(BUSY, 12)], {
      tone: { wave: "0z".repeat(48) + "z".repeat(96) },
    });
    expect(backdropOf(long).scenes.map(({ loud, fine }) => [loud, fine])).toEqual([
      [0.5, 1],
      [1, 0],
    ]);
  });

  it("rise は、いちばん音の大きい場面を 1 とする", () => {
    const long = songOf([section(BUSY, 12), section(BUSY, 12)], {
      tone: { wave: "9".repeat(96) + "i".repeat(96) },
    });
    expect(backdropOf(long).scenes.map(({ rise }) => rise)).toEqual([0.5, 1]);
  });

  it("音を測っていない曲は、波がない", () => {
    expect(backdropOf(songOf([section(BUSY, 8)])).scenes[0]).toMatchObject({ wave: [], loud: 0 });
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

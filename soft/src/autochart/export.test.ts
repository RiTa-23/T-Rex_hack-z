import { expect, it } from "vite-plus/test";

import { toSongSource } from "#/autochart/export";
import { PARTS } from "#/config";
import { toSteps, type Song } from "#/score/chart";

const song: Song = {
  id: "my-song",
  title: "じぶんの きょく",
  artist: "じぶん",
  music: "blob:test",
  gain: 1,
  bpm: 97.5,
  firstBarMs: 123,
  sections: [
    {
      name: "1〜2 小節",
      bars: {
        taiko: ["x...x...", "x.x.x.x."],
        handbell: ["x.......", "........"],
        castanets: ["..x...x.", "..x...x."],
        triangle: [".x.x.x.x", "........"],
      },
    },
    {
      name: "3〜3 小節",
      bars: {
        taiko: ["x......."],
        handbell: ["x......."],
        castanets: ["x......."],
        triangle: ["x......."],
      },
    },
  ],
};

it("src/score/ の曲と同じ形で書き出す", () => {
  const source = toSongSource(song);
  expect(source).toContain(`import music from "#/assets/music/my-song.mp3";`);
  expect(source).toContain(`export const mySong: Song = {`);
  expect(source).toContain(`  bpm: 97.5,`);
  expect(source).toContain(`  firstBarMs: 123,`);
  // 1 小節は、見やすいように半分で空白を入れる。
  expect(source).toContain(`taiko: ["x... x...", "x.x. x.x."],`);
});

it("書き出した小節を読み戻すと、元の譜面と同じになる", () => {
  const source = toSongSource(song);
  const sections = source.split("name: ").slice(1);
  expect(sections).toHaveLength(song.sections.length);
  for (const [index, text] of sections.entries()) {
    for (const { id } of PARTS) {
      const line = text.match(new RegExp(`${id}: (\\[.*\\]),`))![1];
      expect(toSteps(JSON.parse(line) as string[])).toBe(toSteps(song.sections[index].bars[id]));
    }
  }
});

it("数字で始まる id は、変数の名前の頭に song を付ける", () => {
  expect(toSongSource({ ...song, id: "12345" })).toContain(`export const song12345: Song = {`);
});

it.each([
  ["Shining-Star", "ShiningStar"],
  ["my--song-", "mySong"],
  ["class", "songClass"],
  ["music", "songMusic"],
  ["sections", "songSections"],
])("id が %s なら、変数の名前は %s にする", (id, name) => {
  expect(toSongSource({ ...song, id })).toContain(`export const ${name}: Song = {`);
});

it("曲の名前に改行があっても、1 行のコメントに収める", () => {
  const source = toSongSource({ ...song, title: "First\nSecond" });
  expect(source).toContain("// 「First Second」の譜面。");
});

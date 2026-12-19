import { describe, expect, it } from "vite-plus/test";

import { APPROACH_MS, PARTS } from "#/config";
import { createScore, creditOf, MY_SONG_ARTIST, STEPS_PER_BAR, toSteps } from "#/score/chart";
import { isMySongId } from "#/my-songs/id";
import { DEFAULT_SONG, findSong, readSong, SONGS } from "#/score/songs";

describe.each(SONGS)("$title の譜面", (song) => {
  it.each(song.sections)(
    "$name は、どのパートも小節の数がそろい、1 小節が 8 文字になっている",
    ({ bars }) => {
      for (const { id } of PARTS) {
        expect(bars[id]).toHaveLength(bars.taiko.length);
        for (const bar of bars[id]) {
          expect(toSteps([bar])).toMatch(/^[x.]+$/);
          expect(toSteps([bar])).toHaveLength(STEPS_PER_BAR);
        }
      }
    },
  );

  it("最初のノーツも、曲が始まってからレーンの上端に現れる", () => {
    expect(createScore(song, 0).entries[0].time).toBeGreaterThan(APPROACH_MS);
  });

  it("最後は全員で同時に叩く", () => {
    const { entries } = createScore(song, 0);
    const last = entries.at(-1)!.time;
    const finale = entries.filter((entry) => entry.time === last).map((entry) => entry.value);
    expect(finale).toHaveLength(PARTS.length);
    expect(new Set(finale)).toEqual(new Set(PARTS.map((part) => part.id)));
  });

  it("曲を流し始める時刻のぶんだけ、全体が後ろにずれる", () => {
    expect(createScore(song, 5000).entries[0].time).toBeCloseTo(
      createScore(song, 0).entries[0].time + 5000,
    );
  });
});

describe("creditOf", () => {
  it("曲の名前と、利用ルールにあわせた作者の書き方をつなぐ", () => {
    expect(creditOf(DEFAULT_SONG)).toBe("きょく: シャイニングスター (音楽：魔王魂)");
  });

  it("じぶんで入れた曲は名前だけ書く", () => {
    const song = { ...DEFAULT_SONG, title: "てすと", artist: MY_SONG_ARTIST };
    expect(creditOf(song)).toBe("きょく: てすと");
  });
});

describe("曲の一覧", () => {
  it("id は重ならず、URL にそのまま書ける", () => {
    const ids = SONGS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it("じぶんの曲の id の形とは重ならない", () => {
    for (const { id } of SONGS) expect(isMySongId(id)).toBe(false);
  });
});

describe("みじかい版", () => {
  it("30 秒ほどで終わる", () => {
    const short = SONGS.find(({ id }) => id === "shining-star-short")!;
    const last = createScore(short, 0).entries.at(-1)!.time;
    expect(last).toBeGreaterThan(25_000);
    expect(last).toBeLessThan(40_000);
  });
});

describe("readSong と findSong", () => {
  it("一覧にある曲の id だけを読む", () => {
    expect(readSong({ song: "burning-heart" })).toEqual({ song: "burning-heart" });
    expect(readSong({ song: "nothing" })).toEqual({});
    expect(readSong({})).toEqual({});
  });

  it("ルーターが数値として読んだ id も読む", () => {
    expect(readSong({ song: 12345 })).toEqual({ song: "12345" });
  });

  it("指定がなければ先頭の曲になる", () => {
    expect(findSong({})).toBe(DEFAULT_SONG);
    expect(findSong({ song: "burning-heart" }).id).toBe("burning-heart");
  });
});

describe("じぶんの曲の id", () => {
  it("?song= に書いてあれば読む (中身は /play が端末から読み出す)", () => {
    expect(readSong({ song: "my-0123abcd" })).toEqual({ song: "my-0123abcd" });
    expect(readSong({ song: "my-xyz" })).toEqual({});
  });

  it("findSong は用意してある曲だけを探すので、先頭の曲になる", () => {
    expect(findSong({ song: "my-0123abcd" })).toBe(DEFAULT_SONG);
  });
});

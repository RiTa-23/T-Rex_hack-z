import { describe, expect, it } from "vite-plus/test";

import { APPROACH_MS, PARTS } from "#/config";
import { createScore, creditOf, STEPS_PER_BAR, toSteps } from "#/score/chart";
import { CUSTOM_SONG_ID, setCustomSong } from "#/score/custom-song";
import { DEFAULT_SONG, findSong, isCustomSongMissing, readSong, SONGS } from "#/score/songs";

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
});

describe("曲の一覧", () => {
  it("id は重ならず、URL にそのまま書ける", () => {
    const ids = SONGS.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
  });

  it("持ち込んだ曲の id とは重ならない", () => {
    expect(SONGS.map(({ id }) => id)).not.toContain(CUSTOM_SONG_ID);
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

describe("持ち込んだ曲 (じぶんの きょく)", () => {
  it("作る前は、?song= に書いてあっても先頭の曲になり、ないことが分かる", () => {
    expect(readSong({ song: CUSTOM_SONG_ID })).toEqual({ song: CUSTOM_SONG_ID });
    expect(isCustomSongMissing({ song: CUSTOM_SONG_ID })).toBe(true);
    expect(findSong({ song: CUSTOM_SONG_ID })).toBe(DEFAULT_SONG);
  });

  it("作ったあとは、その曲で遊ぶ", () => {
    const song = { ...DEFAULT_SONG, id: CUSTOM_SONG_ID, music: "blob:test" };
    setCustomSong(song);
    expect(isCustomSongMissing({ song: CUSTOM_SONG_ID })).toBe(false);
    expect(findSong({ song: CUSTOM_SONG_ID })).toBe(song);
    // ほかの曲を選んだときは、持ち込んだ曲の有無を気にしない。
    expect(isCustomSongMissing({ song: "burning-heart" })).toBe(false);
  });
});

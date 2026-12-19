import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vite-plus/test";
import { ANALYSIS_VERSION, type Analysis } from "#/autochart/build";
import {
  deleteMySong,
  getMySong,
  isOutdated,
  listMySongs,
  MY_SONG_ARTIST,
  putMySong,
  toPreviewSong,
  type MySongRecord,
} from "#/my-songs/store";

const BAR = "x...x...";
const analysis: Analysis = {
  bpm: 120,
  firstBarMs: 500,
  bars: { taiko: [BAR, BAR], handbell: [BAR, BAR], castanets: [BAR, BAR], triangle: [BAR, BAR] },
  tone: { loudness: "99", low: 1.4, high: 0.9 },
};

function record(id: string, addedAt: number, title = id): MySongRecord {
  return {
    id,
    title,
    fileName: `${title}.mp3`,
    addedAt,
    file: new Blob(["dummy"], { type: "audio/mpeg" }),
    analysis,
    version: ANALYSIS_VERSION,
  };
}

describe("じぶんの曲の保存", () => {
  beforeEach(async () => {
    for (const { id } of await listMySongs()) await deleteMySong(id);
  });

  it("何曲でも保存でき、追加した順に並ぶ", async () => {
    await putMySong(record("my-00000002", 2));
    await putMySong(record("my-00000001", 1));
    await putMySong(record("my-00000003", 3));
    expect((await listMySongs()).map(({ id }) => id)).toEqual([
      "my-00000001",
      "my-00000002",
      "my-00000003",
    ]);
  });

  it("id で読み出せ、なければ undefined", async () => {
    await putMySong(record("my-0000000a", 1, "あいう"));
    expect((await getMySong("my-0000000a"))?.title).toBe("あいう");
    expect(await getMySong("my-0000000b")).toBeUndefined();
  });

  it("同じ id で保存し直すと置き換わる", async () => {
    await putMySong(record("my-0000000a", 1, "まえ"));
    await putMySong(record("my-0000000a", 1, "あと"));
    const list = await listMySongs();
    expect(list).toHaveLength(1);
    expect(list[0].title).toBe("あと");
  });

  it("消すと一覧からなくなり、ほかの曲は残る", async () => {
    await putMySong(record("my-0000000a", 1));
    await putMySong(record("my-0000000b", 2));
    await deleteMySong("my-0000000a");
    expect((await listMySongs()).map(({ id }) => id)).toEqual(["my-0000000b"]);
  });
});

describe("isOutdated", () => {
  it("解析のしくみの版が違えば、解析し直す", () => {
    expect(isOutdated(record("my-0000000a", 1))).toBe(false);
    expect(isOutdated({ ...record("my-0000000a", 1), version: ANALYSIS_VERSION - 1 })).toBe(true);
  });
});

describe("toPreviewSong", () => {
  it("id と名前を引き継ぎ、作者の欄にはじぶんで入れた曲と書く", () => {
    const song = toPreviewSong(record("my-0000000a", 1, "わたしの きょく"));
    expect(song.id).toBe("my-0000000a");
    expect(song.title).toBe("わたしの きょく");
    expect(song.artist).toBe(MY_SONG_ARTIST);
    expect(song.bpm).toBe(120);
  });
});

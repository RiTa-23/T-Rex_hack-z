import { describe, expect, it } from "vite-plus/test";

import {
  mergeLookup,
  pickRelease,
  readToc,
  trackMetaOf,
  type DiscInfo,
} from "#/my-songs/disc-info";
import type { Toc } from "#/my-songs/disc-toc";
import type { Folder } from "#/my-songs/folder";

const TOC: Toc = { first: 1, last: 2, leadout: 40_000, offsets: [150, 20_000] };

const track = (position: number, title: string, artist?: string, length?: number) => ({
  position,
  title,
  length,
  ...(artist && { "artist-credit": [{ name: artist }] }),
});

describe("MusicBrainz の答えからアルバムを選ぶ", () => {
  it("Disc ID がぴったりのアルバムを選び、曲の名前と画像の URL を返す", () => {
    const found = pickRelease(
      {
        releases: [
          {
            id: "other",
            title: "ちがう",
            "cover-art-archive": { front: true },
            media: [{ discs: [], tracks: [track(1, "x"), track(2, "y")] }],
          },
          {
            id: "rel",
            title: "アルバム ",
            "artist-credit": [{ name: "A", joinphrase: " & " }, { name: "B" }],
            "cover-art-archive": { front: true },
            "release-group": { id: "rg" },
            media: [
              { discs: [{ id: "ID" }], tracks: [track(2, "にきょくめ", "C"), track(1, "いち")] },
            ],
          },
        ],
      },
      "ID",
      TOC,
    );
    expect(found?.info).toEqual({
      album: "アルバム",
      artist: "A & B",
      first: 1,
      tracks: [
        { title: "いち", artist: "A & B" },
        { title: "にきょくめ", artist: "C" },
      ],
    });
    expect(found?.covers).toEqual([
      "https://coverartarchive.org/release/rel/front-500",
      "https://coverartarchive.org/release-group/rg/front-500",
    ]);
  });

  it("あいまい検索の答えでは、曲の数が同じで画像のあるものを選ぶ", () => {
    const found = pickRelease(
      {
        releases: [
          { id: "three", media: [{ tracks: [track(1, "a"), track(2, "b"), track(3, "c")] }] },
          { id: "plain", media: [{ tracks: [track(1, "a"), track(2, "b")] }] },
          {
            id: "art",
            "cover-art-archive": { front: true },
            media: [{ tracks: [track(1, "a"), track(2, "b")] }],
          },
        ],
      },
      "ID",
      TOC,
    );
    expect(found?.covers[0]).toBe("https://coverartarchive.org/release/art/front-500");
  });

  it("あいまい検索で曲の数が同じディスクが並んだら、曲の長さが TOC に近いほうを選ぶ", () => {
    // TOC の曲の長さは やく 264.7 秒と 266.7 秒。
    const found = pickRelease(
      {
        releases: [
          {
            id: "two-discs",
            "cover-art-archive": { front: true },
            media: [
              { tracks: [track(1, "べつ", "A", 100_000), track(2, "べつ", "A", 400_000)] },
              { tracks: [track(1, "これ", "A", 265_000), track(2, "これ", "A", 263_000)] },
            ],
          },
        ],
      },
      "ID",
      TOC,
    );
    expect(found?.info.tracks[0].title).toBe("これ");
  });

  it("合うものがなければ undefined", () => {
    expect(pickRelease(undefined, "ID", TOC)).toBeUndefined();
    expect(pickRelease({ releases: [{ id: "x", media: [] }] }, "ID", TOC)).toBeUndefined();
  });
});

describe("フォルダの曲と CD の曲を合わせる", () => {
  const info: DiscInfo = {
    album: "アルバム",
    artist: "A",
    first: 1,
    tracks: [
      { title: "いち", artist: "A" },
      { title: "に", artist: "A" },
      { title: "さん", artist: "A" },
    ],
    cover: "https://example.com/c.jpg",
  };

  it("ファイルの名前のトラック番号で合わせる", () => {
    const folder: Folder = { name: "CD", files: [new File([], "3 Audio Track.aiff")] };
    expect(trackMetaOf(info, folder, 0)).toEqual({
      title: "さん",
      artist: "A",
      album: "アルバム",
      cover: "https://example.com/c.jpg",
    });
  });

  it("同じトラック番号のファイルが 2 つあれば、どちらにも曲の名前は付けない (ジャケットは付ける)", () => {
    const folder: Folder = {
      name: "CD",
      files: [new File([], "1 a.aiff"), new File([], "1 b.aiff"), new File([], "2 c.aiff")],
    };
    expect(trackMetaOf(info, folder, 0)).toEqual({
      title: "",
      artist: "A",
      album: "アルバム",
      cover: "https://example.com/c.jpg",
    });
    expect(trackMetaOf(info, folder, 1)?.title).toBe("");
    expect(trackMetaOf(info, folder, 2)?.title).toBe("に");
  });

  it("曲の名前が取れていなくても、ジャケットは付ける", () => {
    const folder: Folder = { name: "CD", files: [new File([], "1 a.aiff")] };
    const meta = trackMetaOf({ ...info, tracks: [] }, folder, 0);
    expect(meta?.title).toBe("");
    expect(meta?.cover).toBe("https://example.com/c.jpg");
  });

  it("番号がなければ並びの順で合わせる", () => {
    const folder: Folder = { name: "CD", files: [new File([], "a.aiff"), new File([], "b.aiff")] };
    expect(trackMetaOf(info, folder, 1)?.title).toBe("に");
  });
});

describe("フォルダから TOC を読む", () => {
  it(".TOC.plist が読めなければ、AIFF の長さから組み立てる", async () => {
    const toc = new File([], ".TOC.plist");
    toc.text = () => Promise.reject(new Error("よめない"));
    // 頭だけの AIFF (COMM のフレーム数が 588 × 100)。
    const head = new Uint8Array(12 + 8 + 18);
    const view = new DataView(head.buffer);
    head.set(new TextEncoder().encode("FORM"), 0);
    head.set(new TextEncoder().encode("AIFF"), 8);
    head.set(new TextEncoder().encode("COMM"), 12);
    view.setUint32(16, 18);
    view.setUint32(22, 588 * 100);
    const folder: Folder = { name: "CD", files: [new File([head], "1 a.aiff")], toc };
    expect(await readToc(folder)).toEqual({ first: 1, last: 1, leadout: 250, offsets: [150] });
  });

  it(".TOC.plist がなく、AIFF でない曲があれば探さない", async () => {
    const folder: Folder = { name: "x", files: [new File(["abc"], "a.mp3")] };
    expect(await readToc(folder)).toBeUndefined();
  });
});

describe("MusicBrainz と中継の答えを合わせる", () => {
  const fromMusicBrainz: DiscInfo = {
    album: "MB のアルバム",
    artist: "MB",
    first: 1,
    tracks: [{ title: "いち", artist: "MB" }],
  };

  it("MusicBrainz で見つかっていれば、名前はそのまま、画像だけ中継のものを足す", () => {
    expect(mergeLookup(fromMusicBrainz, { cover: "/api/disc/cover?src=x" }, 1, "blob")).toEqual({
      ...fromMusicBrainz,
      cover: "blob",
    });
  });

  it("中継だけで分かったら、gnudb の名前と画像を使う", () => {
    expect(
      mergeLookup(undefined, { album: "アルバム", artist: "A", tracks: ["いち", "に"] }, 1, "blob"),
    ).toEqual({
      album: "アルバム",
      artist: "A",
      first: 1,
      tracks: [
        { title: "いち", artist: "A" },
        { title: "に", artist: "A" },
      ],
      cover: "blob",
    });
  });

  it("どちらからも何も分からなければ undefined", () => {
    expect(mergeLookup(undefined, {}, 1, undefined)).toBeUndefined();
    expect(mergeLookup(undefined, undefined, 1, undefined)).toBeUndefined();
  });
});

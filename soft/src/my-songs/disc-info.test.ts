import { describe, expect, it } from "vite-plus/test";

import { pickRelease, readToc, trackMetaOf, type DiscInfo } from "#/my-songs/disc-info";
import type { Toc } from "#/my-songs/disc-toc";
import type { Folder } from "#/my-songs/folder";

const TOC: Toc = { first: 1, last: 2, leadout: 40_000, offsets: [150, 20_000] };

const track = (position: number, title: string, artist?: string) => ({
  position,
  title,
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

  it("番号がなければ並びの順で合わせる", () => {
    const folder: Folder = { name: "CD", files: [new File([], "a.aiff"), new File([], "b.aiff")] };
    expect(trackMetaOf(info, folder, 1)?.title).toBe("に");
  });
});

describe("フォルダから TOC を読む", () => {
  it(".TOC.plist がなく、AIFF でない曲があれば探さない", async () => {
    const folder: Folder = { name: "x", files: [new File(["abc"], "a.mp3")] };
    expect(await readToc(folder)).toBeUndefined();
  });
});

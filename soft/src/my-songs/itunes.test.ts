import { describe, expect, it } from "vite-plus/test";

import { isAlbumLikeName, normalize, pickAlbum, searchUrl } from "#/my-songs/itunes";

const result = (collectionName: string, artistName: string, id = 1) => ({
  wrapperType: "collection",
  collectionName,
  artistName,
  artworkUrl100: `https://is1-ssl.mzstatic.com/image/thumb/Music/${id}/source/100x100bb.jpg`,
});

describe("iTunes の検索", () => {
  it("日本のストアでアルバムを探す URL", () => {
    const url = new URL(searchUrl("すてきな アルバム"));
    expect(url.hostname).toBe("itunes.apple.com");
    expect(url.searchParams.get("term")).toBe("すてきな アルバム");
    expect(url.searchParams.get("country")).toBe("JP");
    expect(url.searchParams.get("entity")).toBe("album");
  });

  it("名前の合うアルバムを選び、大きな画像の URL にする", () => {
    const found = pickAlbum(
      { results: [result("ちがう", "A", 1), result("はじめてのアルバム (Deluxe)", "B", 2)] },
      "はじめての アルバム",
    );
    expect(found).toEqual({
      album: "はじめてのアルバム (Deluxe)",
      artist: "B",
      artwork: "https://is1-ssl.mzstatic.com/image/thumb/Music/2/source/600x600bb.jpg",
    });
  });

  it("アーティストも合うものを先に選ぶ", () => {
    const found = pickAlbum(
      { results: [result("ベスト", "だれか", 1), result("ベスト", "すてきな バンド", 2)] },
      "ベスト",
      "すてきなバンド",
    );
    expect(found?.artist).toBe("すてきな バンド");
  });

  it("名前の合うものがなければ選ばない (違う CD のジャケットを出さない)", () => {
    expect(pickAlbum({ results: [result("ちがう", "A")] }, "アルバム")).toBeUndefined();
    expect(pickAlbum({ results: [] }, "アルバム")).toBeUndefined();
    expect(pickAlbum(undefined, "アルバム")).toBeUndefined();
  });
});

describe("名前の比べ方", () => {
  it("全角と半角・大文字と小文字・空白と記号の違いを無くす", () => {
    expect(normalize("ＡＢＣ　Ｄ！")).toBe(normalize("abc d"));
  });

  it("名前の付いていない CD のフォルダは、アルバムの名前として使わない", () => {
    expect(isAlbumLikeName("Audio CD")).toBe(false);
    expect(isAlbumLikeName("オーディオ CD")).toBe(false);
    expect(isAlbumLikeName("")).toBe(false);
    expect(isAlbumLikeName("はじめてのアルバム")).toBe(true);
  });
});

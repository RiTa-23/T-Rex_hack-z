import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { routeDiscRequest, type DiscLookup } from "#/my-songs/disc-server";

const ARTWORK = "https://is1-ssl.mzstatic.com/image/thumb/Music/1/source/100x100bb.jpg";

/** iTunes の代わり。届いた URL を calls に残す。 */
function stubFetch() {
  const calls: URL[] = [];
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const url = new URL(String(input));
    calls.push(url);
    if (url.hostname === "itunes.apple.com") {
      return Response.json({
        results: [
          { collectionName: "アルバム", artistName: "すてきな バンド", artworkUrl100: ARTWORK },
        ],
      });
    }
    return new Response("Not Found", { status: 404 });
  });
  return calls;
}

async function lookup(params: Record<string, string>): Promise<DiscLookup> {
  const response = await routeDiscRequest(
    new Request(`https://example.com/api/disc/lookup?${new URLSearchParams(params)}`),
  );
  return (await response!.json()) as DiscLookup;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ジャケット探しの中継", () => {
  it("MusicBrainz で分かったアルバムの名前で、iTunes を検索する", async () => {
    const calls = stubFetch();
    const found = await lookup({ album: "アルバム", artist: "すてきな バンド", name: "Audio CD" });
    expect(calls[0].searchParams.get("term")).toBe("すてきな バンド アルバム");
    expect(found).toEqual({
      album: "アルバム",
      artist: "すてきな バンド",
      cover: `/api/disc/cover?src=${encodeURIComponent(ARTWORK.replace("100x100", "600x600"))}`,
    });
  });

  it("アルバムの名前が分からなければ、CD のフォルダの名前で検索する", async () => {
    const calls = stubFetch();
    const found = await lookup({ name: "アルバム" });
    expect(calls[0].searchParams.get("term")).toBe("アルバム");
    expect(found.cover).toContain("/api/disc/cover?src=");
  });

  it("名前の手がかりがなければ、何も探さない", async () => {
    const calls = stubFetch();
    expect(await lookup({ name: "Audio CD" })).toEqual({});
    expect(calls).toEqual([]);
  });

  it("画像の中継は mzstatic.com だけを通す", async () => {
    stubFetch();
    const forbidden = await routeDiscRequest(
      new Request("https://example.com/api/disc/cover?src=https%3A%2F%2Fevil.example%2Fa.jpg"),
    );
    expect(forbidden?.status).toBe(403);
  });

  it("/api/disc/ でなければ答えない", async () => {
    expect(await routeDiscRequest(new Request("https://example.com/play"))).toBeUndefined();
  });
});

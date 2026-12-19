import { afterEach, describe, expect, it, vi } from "vite-plus/test";

import { routeDiscRequest, tocOfParam, type DiscLookup } from "#/my-songs/disc-server";

const TOC = "1+2+30000+150+15000";
const ARTWORK = "https://is1-ssl.mzstatic.com/image/thumb/Music/1/source/100x100bb.jpg";

/** gnudb と iTunes の代わり。届いた URL を calls に残す。 */
function stubFetch() {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const url = new URL(String(input));
    calls.push(url.href);
    if (url.hostname === "gnudb.gnudb.org") {
      const command = url.searchParams.get("cmd") ?? "";
      if (command.startsWith("cddb query")) return new Response("200 jpop 0a0b0c02 x / y\r\n");
      return new Response(
        "210 jpop 0a0b0c02\r\nDTITLE=すてきな バンド / アルバム\r\nTTITLE0=いち\r\nTTITLE1=に\r\n.\r\n",
      );
    }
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

async function lookup(query: string, email?: string): Promise<DiscLookup> {
  const response = await routeDiscRequest(
    new Request(`https://example.com/api/disc/lookup?${query}`),
    { GNUDB_EMAIL: email },
  );
  return (await response!.json()) as DiscLookup;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ジャケット探しの中継", () => {
  it("gnudb でアルバムの名前を引き、iTunes でジャケットを探す", async () => {
    const calls = stubFetch();
    const found = await lookup(`toc=${TOC}&name=Audio+CD`, "someone@example.com");
    expect(found).toEqual({
      album: "アルバム",
      artist: "すてきな バンド",
      tracks: ["いち", "に"],
      cover: `/api/disc/cover?src=${encodeURIComponent(ARTWORK.replace("100x100", "600x600"))}`,
    });
    // メールアドレスは gnudb にだけ送る。
    const gnudb = new URL(calls[0]);
    expect(gnudb.searchParams.get("hello")).toBe("someone example.com t-rex-hack-z 1.0");
    expect(calls.filter((call) => call.includes("someone"))).toHaveLength(2);
  });

  it("メールアドレスの設定がなければ gnudb は使わず、フォルダの名前で探す", async () => {
    const calls = stubFetch();
    const found = await lookup(`toc=${TOC}&name=${encodeURIComponent("アルバム")}`);
    expect(calls.every((call) => !call.includes("gnudb"))).toBe(true);
    expect(calls[0]).toContain(`term=${encodeURIComponent("アルバム")}`);
    expect(found.cover).toContain("/api/disc/cover?src=");
    expect(found.album).toBe("アルバム");
    expect(found.tracks).toBeUndefined();
  });

  it("名前の手がかりがなければ、何も探さない", async () => {
    const calls = stubFetch();
    expect(await lookup(`toc=${TOC}&name=Audio+CD`)).toEqual({});
    expect(calls).toEqual([]);
  });

  it("画像の中継は mzstatic.com だけを通す", async () => {
    stubFetch();
    const forbidden = await routeDiscRequest(
      new Request("https://example.com/api/disc/cover?src=https%3A%2F%2Fevil.example%2Fa.jpg"),
      {},
    );
    expect(forbidden?.status).toBe(403);
  });

  it("/api/disc/ でなければ答えない", async () => {
    expect(await routeDiscRequest(new Request("https://example.com/play"), {})).toBeUndefined();
  });
});

describe("TOC の読み取り", () => {
  it("+ でも空白でも区切れる", () => {
    const toc = { first: 1, last: 2, leadout: 30_000, offsets: [150, 15_000] };
    expect(tocOfParam("1+2+30000+150+15000")).toEqual(toc);
    expect(tocOfParam("1 2 30000 150 15000")).toEqual(toc);
  });

  it("数が合わなければ undefined", () => {
    expect(tocOfParam("1+3+30000+150+15000")).toBeUndefined();
    expect(tocOfParam("a+b")).toBeUndefined();
  });
});

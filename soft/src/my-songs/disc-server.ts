import { DISC_INFO } from "#/config";
import { parseQuery, parseRead, queryCommand, readCommand, type CddbEntry } from "#/my-songs/cddb";
import type { Toc } from "#/my-songs/disc-toc";
import { isAlbumLikeName, pickAlbum, searchUrl } from "#/my-songs/itunes";

// Workers で動く、CD のジャケット探しの中継。ブラウザからは gnudb も iTunes も CORS で直接呼べないので、ここを通す。
//   GET /api/disc/lookup?toc=…&name=…&album=…&artist=…
//     toc (MusicBrainz の書き方) で gnudb を引いてアルバムの名前を知り、その名前で iTunes を検索してジャケットを探す。
//     album と artist が分かっていれば (MusicBrainz で見つかったとき)、gnudb は飛ばす。
//     どちらも分からなければ、name (CD のフォルダの名前) で iTunes を検索する。
//   GET /api/disc/cover?src=…
//     iTunes のジャケットの画像を中継する。mzstatic.com の画像だけを通す。
//
// gnudb は問い合わせにメールアドレスが要る。public なリポジトリに書かないよう、Workers の秘密の設定
// GNUDB_EMAIL から読む (wrangler secret put GNUDB_EMAIL。ローカルは .dev.vars)。なければ gnudb は使わない。

export const DISC_API = "/api/disc/";

/** 答え。分かったものだけ入る。cover はこの Workers の /api/disc/cover の URL。 */
export type DiscLookup = {
  album?: string;
  artist?: string;
  tracks?: string[];
  cover?: string;
};

type Env = { GNUDB_EMAIL?: unknown };

/** /api/disc/ で始まる問い合わせなら答える。違えば undefined (ほかに回す)。 */
export async function routeDiscRequest(request: Request, env: Env): Promise<Response | undefined> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith(DISC_API)) return undefined;
  if (request.method !== "GET") return new Response("Method Not Allowed", { status: 405 });
  if (url.pathname === `${DISC_API}lookup`) {
    const email = typeof env.GNUDB_EMAIL === "string" ? env.GNUDB_EMAIL : undefined;
    return Response.json(await lookup(url.searchParams, email));
  }
  if (url.pathname === `${DISC_API}cover`) return cover(url.searchParams.get("src") ?? "");
  return new Response("Not Found", { status: 404 });
}

async function lookup(params: URLSearchParams, email: string | undefined): Promise<DiscLookup> {
  const toc = tocOfParam(params.get("toc") ?? "");
  let album = params.get("album") ?? "";
  let artist = params.get("artist") ?? "";
  let entry: CddbEntry | undefined;
  if (!album && toc && email) {
    entry = await gnudb(toc, email).catch(() => undefined);
    album = entry?.album ?? "";
    artist = entry?.artist ?? "";
  }
  // アルバムの名前が分からなければ、CD のフォルダの名前 (Mac が付けた名前) で探す。
  const name = params.get("name") ?? "";
  if (!album && isAlbumLikeName(name)) {
    album = name;
    artist = "";
  }

  const found = album ? await itunes(album, artist).catch(() => undefined) : undefined;
  // 名前は gnudb のもの (曲の名前もある) を先に、なければ iTunes で見つかったものを使う。
  return {
    ...(found && { album: found.album, artist: found.artist }),
    ...(entry && { album: entry.album, artist: entry.artist, tracks: entry.tracks }),
    ...(found && { cover: `${DISC_API}cover?src=${encodeURIComponent(found.artwork)}` }),
  };
}

/** gnudb で TOC から CD を引く。いくつか見つかったら、最初のものを使う。 */
async function gnudb(toc: Toc, email: string): Promise<CddbEntry | undefined> {
  const [user, host] = email.split("@");
  if (!user || !host) return undefined;
  const call = async (command: string) => {
    const params = new URLSearchParams({
      cmd: command,
      hello: `${user} ${host} t-rex-hack-z 1.0`,
      // 6 なら UTF-8 で返る (日本語の名前が化けない)。
      proto: "6",
    });
    const response = await fetch(`${DISC_INFO.gnudb}?${params}`, {
      signal: AbortSignal.timeout(DISC_INFO.serverTimeoutMs),
    });
    return response.ok ? response.text() : "";
  };
  const [match] = parseQuery(await call(queryCommand(toc)));
  return match ? parseRead(await call(readCommand(match))) : undefined;
}

async function itunes(album: string, artist: string) {
  const term = artist ? `${artist} ${album}` : album;
  const response = await fetch(searchUrl(term), {
    signal: AbortSignal.timeout(DISC_INFO.serverTimeoutMs),
  });
  if (!response.ok) return undefined;
  // アーティストの名前を入れて見つからなければ、アルバムの名前だけで探し直す。
  const found = pickAlbum(await response.json(), album, artist);
  if (found || !artist) return found;
  return itunes(album, "");
}

/** iTunes の画像を中継する。ほかのサイトの中継には使わせない。 */
async function cover(src: string): Promise<Response> {
  let url: URL;
  try {
    url = new URL(src);
  } catch {
    return new Response("Bad Request", { status: 400 });
  }
  if (url.protocol !== "https:" || !url.hostname.endsWith(".mzstatic.com")) {
    return new Response("Forbidden", { status: 403 });
  }
  const response = await fetch(url, { signal: AbortSignal.timeout(DISC_INFO.serverTimeoutMs) });
  const type = response.headers.get("Content-Type") ?? "";
  if (!response.ok || !type.startsWith("image/")) return new Response("Not Found", { status: 404 });
  return new Response(response.body, {
    headers: { "Content-Type": type, "Cache-Control": "public, max-age=86400" },
  });
}

/** "1+12+198592+150+…" (URL では空白になって届く) を TOC にする。 */
export function tocOfParam(text: string): Toc | undefined {
  const numbers = text
    .trim()
    .split(/[\s+]+/)
    .map(Number);
  if (numbers.length < 4 || numbers.some((value) => !Number.isInteger(value) || value < 0)) {
    return undefined;
  }
  const [first, last, leadout, ...offsets] = numbers;
  if (offsets.length !== last - first + 1 || offsets.length > 99) return undefined;
  return { first, last, leadout, offsets };
}

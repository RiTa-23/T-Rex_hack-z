import { DISC_INFO } from "#/config";
import { isAlbumLikeName, pickAlbum, searchUrl } from "#/my-songs/itunes";

// Workers で動く、CD のジャケット探しの中継。ブラウザからは iTunes を CORS で直接呼べないので、ここを通す。
//   GET /api/disc/lookup?name=…&album=…&artist=…
//     album (MusicBrainz で名前だけ分かったとき) か、なければ name (CD のフォルダの名前) で iTunes を検索して
//     ジャケットを探す。
//   GET /api/disc/cover?src=…
//     iTunes のジャケットの画像を中継する。mzstatic.com の画像だけを通す。

export const DISC_API = "/api/disc/";

/** 答え。見つかったときだけ入る。cover はこの Workers の /api/disc/cover の URL。 */
export type DiscLookup = { album?: string; artist?: string; cover?: string };

/** /api/disc/ で始まる問い合わせなら答える。違えば undefined (ほかに回す)。 */
export async function routeDiscRequest(request: Request): Promise<Response | undefined> {
  const url = new URL(request.url);
  if (!url.pathname.startsWith(DISC_API)) return undefined;
  if (request.method !== "GET") return new Response("Method Not Allowed", { status: 405 });
  if (url.pathname === `${DISC_API}lookup`) return Response.json(await lookup(url.searchParams));
  if (url.pathname === `${DISC_API}cover`) return cover(url.searchParams.get("src") ?? "");
  return new Response("Not Found", { status: 404 });
}

async function lookup(params: URLSearchParams): Promise<DiscLookup> {
  let album = params.get("album") ?? "";
  let artist = params.get("artist") ?? "";
  // アルバムの名前が分からなければ、CD のフォルダの名前 (Mac が付けた名前) で探す。
  const name = params.get("name") ?? "";
  if (!album && isAlbumLikeName(name)) {
    album = name;
    artist = "";
  }
  if (!album) return {};
  const found = await itunes(album, artist).catch(() => undefined);
  if (!found) return {};
  return {
    album: found.album,
    artist: found.artist,
    cover: `${DISC_API}cover?src=${encodeURIComponent(found.artwork)}`,
  };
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

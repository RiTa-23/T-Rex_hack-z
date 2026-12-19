import { DISC_INFO } from "#/config";
import { readAiffFrameCount } from "#/my-songs/aiff";
import { discIdOf, tocOfLengths, tocOfPlist, tocParam, type Toc } from "#/my-songs/disc-toc";
import { trackNumberOf, type Folder } from "#/my-songs/folder";

// CD から曲を入れるとき、どの CD かを MusicBrainz で調べ、アルバムの名前・曲の名前・ジャケットの画像を取ってくる。
// 音楽 CD には画像も曲の名前も入っていないので、CD の TOC (disc-toc.ts) を鍵にして外から探す。
// 見つからなくても、つながらなくても、曲はいつもどおり入る (undefined を返すだけで、エラーにはしない)。
// MusicBrainz には、Disc ID と TOC だけを送る。曲そのものはどこにも送らない。

/** 1 曲ぶん。 */
export type TrackInfo = { title: string; artist: string };

/** CD 1 枚ぶん。tracks はトラック番号の順 (TOC の first から)。cover は画像か、取れなかったときはその URL。 */
export type DiscInfo = {
  album: string;
  artist: string;
  first: number;
  tracks: TrackInfo[];
  cover?: Blob | string;
};

/** 曲を入れるときに、記録に足すもの。 */
export type TrackMeta = TrackInfo & { album: string; cover?: Blob | string };

/** CD (フォルダ) を調べる。わからなければ undefined。 */
export async function lookupDisc(folder: Folder): Promise<DiscInfo | undefined> {
  try {
    const toc = await readToc(folder);
    if (!toc) return undefined;
    const discId = await discIdOf(toc);
    const response = await fetchJson(
      `${DISC_INFO.musicBrainz}/discid/${discId}?toc=${tocParam(toc)}&inc=artists+recordings+release-groups&fmt=json`,
    );
    const found = pickRelease(response, discId, toc);
    if (!found) return undefined;
    return { ...found.info, cover: await fetchCover(found.covers) };
  } catch {
    return undefined;
  }
}

/** フォルダの index 番目の曲の情報。CD の何曲目かは、ファイルの名前のトラック番号で決める。 */
export function trackMetaOf(info: DiscInfo, folder: Folder, index: number): TrackMeta | undefined {
  const file = folder.files[index];
  if (!file) return undefined;
  const number = trackNumberOf(file.name) ?? info.first + index;
  const track = info.tracks[number - info.first];
  if (!track) return undefined;
  return { ...track, album: info.album, cover: info.cover };
}

/** TOC を読む。.TOC.plist があればそれを、なければ AIFF の長さから組み立てる。 */
export async function readToc(folder: Folder): Promise<Toc | undefined> {
  if (folder.toc) {
    const toc = tocOfPlist(await folder.toc.text());
    if (toc) return toc;
  }
  // AIFF でない曲が混ざっていたら、CD ではないので探さない。
  const frames = await Promise.all(folder.files.map(readAiffFrameCount));
  if (frames.some((count) => count === undefined)) return undefined;
  return tocOfLengths(frames as number[]);
}

// ---- MusicBrainz の答えを読む ----

type ArtistCredit = { name?: string; joinphrase?: string }[];

type MbTrack = { position?: number; title?: string; "artist-credit"?: ArtistCredit };

type MbMedium = { discs?: { id?: string }[]; tracks?: MbTrack[] };

type MbRelease = {
  id?: string;
  title?: string;
  "artist-credit"?: ArtistCredit;
  "cover-art-archive"?: { front?: boolean };
  "release-group"?: { id?: string };
  media?: MbMedium[];
};

/** 見つけたアルバムと、ジャケットの画像の URL の候補 (先のほうが確か)。 */
type Found = { info: Omit<DiscInfo, "cover">; covers: string[] };

/**
 * MusicBrainz の答えから、いちばんそれらしいアルバムを選ぶ。
 * Disc ID がぴったりのものを先に、次にジャケットの画像があるものを選ぶ。
 */
export function pickRelease(response: unknown, discId: string, toc: Toc): Found | undefined {
  const releases = (response as { releases?: MbRelease[] } | undefined)?.releases;
  if (!Array.isArray(releases)) return undefined;
  const count = toc.last - toc.first + 1;

  let best: { release: MbRelease; medium: MbMedium; score: number } | undefined;
  for (const release of releases) {
    for (const medium of release.media ?? []) {
      const exact = medium.discs?.some((disc) => disc.id === discId) ?? false;
      const sameCount = medium.tracks?.length === count;
      if (!exact && !sameCount) continue;
      const score = (exact ? 2 : 0) + (release["cover-art-archive"]?.front ? 1 : 0);
      if (!best || score > best.score) best = { release, medium, score };
    }
  }
  if (!best?.release.id) return undefined;

  const { release, medium } = best;
  const artist = creditOf(release["artist-credit"]);
  const tracks = [...(medium.tracks ?? [])]
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
    .map((track) => ({
      title: track.title?.trim() ?? "",
      artist: creditOf(track["artist-credit"]) || artist,
    }));
  const covers: string[] = [];
  const size = DISC_INFO.coverSize;
  if (release["cover-art-archive"]?.front) {
    covers.push(`${DISC_INFO.coverArt}/release/${release.id}/front-${size}`);
  }
  // そのアルバムに画像がなくても、同じアルバムの別の版 (再発など) の画像があれば使う。
  const group = release["release-group"]?.id;
  if (group) covers.push(`${DISC_INFO.coverArt}/release-group/${group}/front-${size}`);
  return {
    info: { album: release.title?.trim() ?? "", artist, first: toc.first, tracks },
    covers,
  };
}

/** "A feat. B" のように、名前とつなぎのことばを並べる。 */
function creditOf(credit: ArtistCredit | undefined): string {
  return (credit ?? [])
    .map(({ name = "", joinphrase = "" }) => name + joinphrase)
    .join("")
    .trim();
}

// ---- 問い合わせ ----

async function fetchJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(DISC_INFO.timeoutMs),
  });
  // 見つからないときは 404 が返る。
  if (!response.ok) return undefined;
  return response.json();
}

/**
 * 候補を順に試し、最初に取れた画像を返す。画像は保存しておき、次からはネットなしで出す。
 * 画像そのものが取れなくても (ブラウザが止めたときなど)、あると分かっている URL なら、それを返して <img> で出す。
 */
async function fetchCover(urls: string[]): Promise<Blob | string | undefined> {
  for (const url of urls) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(DISC_INFO.timeoutMs) });
      if (!response.ok) continue;
      const blob = await response.blob();
      if (blob.type.startsWith("image/")) return blob;
    } catch {
      // 次の候補を試す。
    }
  }
  // 「このアルバムには画像がある」と分かっている最初の候補だけ、URL のまま使う。
  return urls[0]?.includes("/release/") ? urls[0] : undefined;
}

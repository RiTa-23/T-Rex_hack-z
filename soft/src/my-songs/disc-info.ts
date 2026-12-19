import { DISC_INFO } from "#/config";
import { readAiffFrameCount } from "#/my-songs/aiff";
import { discIdOf, tocOfLengths, tocOfPlist, tocParam, type Toc } from "#/my-songs/disc-toc";
import type { DiscLookup } from "#/my-songs/disc-server";
import { trackNumberOf, type Folder } from "#/my-songs/folder";

// CD から曲を入れるとき、どの CD かを MusicBrainz で調べ、アルバムの名前・曲の名前・ジャケットの画像を取ってくる。
// 音楽 CD には画像も曲の名前も入っていないので、CD の TOC (disc-toc.ts) を鍵にして外から探す。
// MusicBrainz で画像が見つからなければ、Workers の中継 (disc-server.ts) に頼む。中継は gnudb で TOC から
// アルバムの名前を引き、その名前で iTunes を検索してジャケットを取る。
// 見つからなくても、つながらなくても、曲はいつもどおり入る (undefined を返すだけで、エラーにはしない)。
// 外に送るのは、Disc ID・TOC・CD のフォルダの名前だけ。曲そのものはどこにも送らない。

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

/**
 * CD (フォルダ) を調べる。わからなければ undefined。
 * 問い合わせは 1 回ごとに DISC_INFO.timeoutMs まで待つが、全体でも DISC_INFO.totalTimeoutMs で打ち切る。
 * 曲の取り込みはこの答えを待つので、遅いときにうしろの曲まで待たせないため。
 */
export function lookupDisc(folder: Folder): Promise<DiscInfo | undefined> {
  return Promise.race([
    lookup(folder),
    new Promise<undefined>((resolve) => setTimeout(resolve, DISC_INFO.totalTimeoutMs)),
  ]);
}

async function lookup(folder: Folder): Promise<DiscInfo | undefined> {
  try {
    const toc = await readToc(folder);
    const fromMusicBrainz = toc ? await lookupMusicBrainz(toc).catch(() => undefined) : undefined;
    if (fromMusicBrainz?.cover) return fromMusicBrainz;
    // TOC が読めなくても、CD のフォルダの名前で探せることがあるので、中継には頼む。
    const fromServer = await lookupServer(toc, folder.name, fromMusicBrainz).catch(() => undefined);
    const cover = fromServer?.cover ? await fetchCover([fromServer.cover]) : undefined;
    return mergeLookup(fromMusicBrainz, fromServer, toc?.first ?? 1, cover);
  } catch {
    return undefined;
  }
}

async function lookupMusicBrainz(toc: Toc): Promise<DiscInfo | undefined> {
  const discId = await discIdOf(toc);
  const response = await fetchJson(
    `${DISC_INFO.musicBrainz}/discid/${discId}?toc=${tocParam(toc)}&inc=artists+recordings+release-groups&fmt=json`,
  );
  const found = pickRelease(response, discId, toc);
  if (!found) return undefined;
  return { ...found.info, cover: await fetchCover(found.covers) };
}

/** Workers の中継に頼む。MusicBrainz でアルバムの名前が分かっていれば、それで探してもらう。 */
async function lookupServer(
  toc: Toc | undefined,
  name: string,
  known: DiscInfo | undefined,
): Promise<DiscLookup | undefined> {
  const params = new URLSearchParams({
    ...(toc && { toc: tocParam(toc) }),
    name,
    ...(known?.album && { album: known.album, artist: known.artist }),
  });
  // 中継は gnudb と iTunes に何度か問い合わせるので、1 回ぶんより長く待つ。全体の打ち切りは lookupDisc がする。
  return (await fetchJson(`/api/disc/lookup?${params}`, DISC_INFO.totalTimeoutMs)) as
    | DiscLookup
    | undefined;
}

/**
 * MusicBrainz と中継の答えを合わせる。名前は MusicBrainz を先に、画像は中継のものを使う。
 * どちらからも何も分からなければ undefined。
 */
export function mergeLookup(
  fromMusicBrainz: DiscInfo | undefined,
  fromServer: DiscLookup | undefined,
  first: number,
  cover: Blob | string | undefined,
): DiscInfo | undefined {
  if (fromMusicBrainz) return { ...fromMusicBrainz, ...(cover && { cover }) };
  if (!fromServer?.album && !cover) return undefined;
  const artist = fromServer?.artist ?? "";
  return {
    album: fromServer?.album ?? "",
    artist,
    first,
    tracks: (fromServer?.tracks ?? []).map((title) => ({ title, artist })),
    cover,
  };
}

/**
 * フォルダの index 番目の曲の情報。CD の何曲目かは、ファイルの名前のトラック番号で決める。
 * 曲の名前が分からないとき (同じトラック番号のファイルが 2 つ以上あってどれがその曲か分からない、
 * 曲の名前が取れなかった) は title を空にする。アルバムの名前とジャケットは CD 全体のものなので付ける。
 */
export function trackMetaOf(info: DiscInfo, folder: Folder, index: number): TrackMeta | undefined {
  const file = folder.files[index];
  if (!file) return undefined;
  const numberOf = (at: number) => trackNumberOf(folder.files[at].name) ?? info.first + at;
  const number = numberOf(index);
  const ambiguous = folder.files.some((_, at) => at !== index && numberOf(at) === number);
  const track = ambiguous ? undefined : info.tracks[number - info.first];
  return {
    title: track?.title ?? "",
    artist: track?.artist || info.artist,
    album: info.album,
    cover: info.cover,
  };
}

/** TOC を読む。.TOC.plist があればそれを、なければ AIFF の長さから組み立てる。 */
export async function readToc(folder: Folder): Promise<Toc | undefined> {
  if (folder.toc) {
    // 読めなくても、下の AIFF の長さから組み立てる。
    const toc = tocOfPlist(await folder.toc.text().catch(() => ""));
    if (toc) return toc;
  }
  // AIFF でない曲が混ざっていたら、CD ではないので探さない。
  const frames = await Promise.all(folder.files.map(readAiffFrameCount));
  if (frames.some((count) => count === undefined)) return undefined;
  return tocOfLengths(frames as number[]);
}

// ---- MusicBrainz の答えを読む ----

type ArtistCredit = { name?: string; joinphrase?: string }[];

type MbTrack = {
  position?: number;
  title?: string;
  /** 曲の長さのミリ秒。 */
  length?: number;
  "artist-credit"?: ArtistCredit;
};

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

/** 曲の長さの違いを、この幅 (1 曲あたりのミリ秒) ごとにまとめて比べる。これより小さい違いは同じとみなす。 */
const LENGTH_STEP_MS = 2000;
/** MusicBrainz に曲の長さがないときの違いとみなすミリ秒。 */
const MISSING_LENGTH_MS = 10_000;

/**
 * MusicBrainz の答えから、いちばんそれらしいアルバムを選ぶ。
 * Disc ID がぴったりのものを先に、次に曲の長さが TOC に近いものを、最後にジャケットの画像があるものを選ぶ。
 * あいまい検索では、同じ曲の数の別のディスク (2 枚組のもう 1 枚など) も返るので、曲の長さで見分ける。
 */
export function pickRelease(response: unknown, discId: string, toc: Toc): Found | undefined {
  const releases = (response as { releases?: MbRelease[] } | undefined)?.releases;
  if (!Array.isArray(releases)) return undefined;
  const count = toc.last - toc.first + 1;
  const lengths = toc.offsets.map(
    (offset, at) => (((toc.offsets[at + 1] ?? toc.leadout) - offset) / 75) * 1000,
  );

  // 小さいほど良い順位 [ぴったりでない, 長さの違い, 画像がない]。
  let best: { release: MbRelease; medium: MbMedium; rank: number[] } | undefined;
  for (const release of releases) {
    for (const medium of release.media ?? []) {
      const exact = medium.discs?.some((disc) => disc.id === discId) ?? false;
      const tracks = medium.tracks ?? [];
      if (!exact && tracks.length !== count) continue;
      const error = exact
        ? 0
        : tracks.reduce(
            (sum, track, at) =>
              sum +
              (track.length === undefined
                ? MISSING_LENGTH_MS
                : Math.abs(track.length - lengths[at])),
            0,
          );
      const rank = [
        exact ? 0 : 1,
        Math.round(error / (count * LENGTH_STEP_MS)),
        release["cover-art-archive"]?.front ? 0 : 1,
      ];
      if (!best || compareRank(rank, best.rank) < 0) best = { release, medium, rank };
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

function compareRank(a: number[], b: number[]): number {
  for (let at = 0; at < a.length; at++) {
    if (a[at] !== b[at]) return a[at] - b[at];
  }
  return 0;
}

/** "A feat. B" のように、名前とつなぎのことばを並べる。 */
function creditOf(credit: ArtistCredit | undefined): string {
  return (credit ?? [])
    .map(({ name = "", joinphrase = "" }) => name + joinphrase)
    .join("")
    .trim();
}

// ---- 問い合わせ ----

async function fetchJson(url: string, timeoutMs: number = DISC_INFO.timeoutMs): Promise<unknown> {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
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
      // 大きすぎる画像は保存しない (端末の保存場所を圧迫して、曲まで保存できなくなるのを避ける)。
      if (blob.type.startsWith("image/") && blob.size <= DISC_INFO.maxCoverBytes) return blob;
    } catch {
      // 次の候補を試す。
    }
  }
  // 「このアルバムには画像がある」と分かっている最初の候補だけ、URL のまま使う。
  return urls[0]?.includes("/release/") ? urls[0] : undefined;
}

// iTunes Search API で、アルバムの名前からジャケットの画像を探すための決まりごと。
// 問い合わせは Workers (disc-server.ts) から行う。ここは URL を作ったり答えを読んだりするだけ。
// iTunes Search API はキーなしで使えるが、1 分に 20 回ほどまで。CD 1 枚につき 1 回しか呼ばない。

/** 日本の CD が多い、日本のストアで探す。 */
const COUNTRY = "JP";
/** 取ってくる画像の大きさ (ピクセル)。iTunes は URL の大きさを書きかえると、その大きさで返す。 */
const ARTWORK_SIZE = 600;

/** 見つかったアルバム。artwork は画像の URL。 */
export type ItunesAlbum = { album: string; artist: string; artwork: string };

type ItunesResult = {
  wrapperType?: string;
  collectionName?: string;
  artistName?: string;
  artworkUrl100?: string;
};

/** アルバムを探す URL。 */
export function searchUrl(term: string): string {
  const params = new URLSearchParams({
    term,
    country: COUNTRY,
    media: "music",
    entity: "album",
    limit: "10",
  });
  return `https://itunes.apple.com/search?${params}`;
}

/**
 * 検索の答えから、探しているアルバムを選ぶ。名前が合うもの (どちらかがどちらかを含む) だけを選ぶ。
 * 合わないものを選ぶと違う CD のジャケットが出てしまうので、なければ undefined。
 * artist が分かっていれば、アーティストの名前も合うものを先に選ぶ。
 */
export function pickAlbum(
  response: unknown,
  album: string,
  artist?: string,
): ItunesAlbum | undefined {
  const results = (response as { results?: ItunesResult[] } | undefined)?.results;
  if (!Array.isArray(results)) return undefined;
  const wanted = normalize(album);
  if (!wanted) return undefined;
  const wantedArtist = artist ? normalize(artist) : "";
  const candidates = results.filter((result) => {
    const name = normalize(result.collectionName ?? "");
    return result.artworkUrl100 && name && (name.includes(wanted) || wanted.includes(name));
  });
  const artistMatches = (result: ItunesResult) => {
    const name = normalize(result.artistName ?? "");
    return (
      wantedArtist !== "" &&
      name !== "" &&
      (name.includes(wantedArtist) || wantedArtist.includes(name))
    );
  };
  const best = candidates.find(artistMatches) ?? candidates[0];
  if (!best?.artworkUrl100) return undefined;
  return {
    album: best.collectionName ?? album,
    artist: best.artistName ?? artist ?? "",
    artwork: best.artworkUrl100.replace(
      /\/\d+x\d+(bb)?\.(jpg|png|webp)$/,
      `/${ARTWORK_SIZE}x${ARTWORK_SIZE}bb.$2`,
    ),
  };
}

/** 比べるための形。全角と半角、大文字と小文字、空白や記号の違いを無くす。 */
export function normalize(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, "");
}

/** Mac が名前を付けられなかった CD のフォルダの名前。これで検索しても見つからない。 */
const UNNAMED = ["audiocd", "オーディオcd", "untitledcd", "cd"];

/** CD のフォルダの名前が、アルバムの名前として使えそうか。 */
export function isAlbumLikeName(name: string): boolean {
  const normalized = normalize(name);
  return normalized !== "" && !UNNAMED.includes(normalized);
}

import type { Toc } from "#/my-songs/disc-toc";

// gnudb (CDDB) で、CD の TOC からアルバムの名前・アーティストの名前・曲の名前を引くための決まりごと。
// gnudb には画像がないので、ここで分かった名前で iTunes を検索してジャケットを取る (itunes.ts)。
// 問い合わせは Workers (disc-server.ts) から行う。ブラウザからは CORS で直接呼べないため。
// ここは文字列を組み立てたり読んだりするだけで、通信はしない (テストで確かめられる)。

/** CDDB の 1 件。category と discId で cddb read する。 */
export type CddbMatch = { category: string; discId: string; title: string };

/** CDDB の中身。tracks はトラックの順。 */
export type CddbEntry = { artist: string; album: string; tracks: string[] };

const seconds = (frames: number) => Math.floor(frames / 75);

/**
 * CDDB の Disc ID (16 進 8 けた)。MusicBrainz の Disc ID とは別のもの。
 * 各トラックの頭の秒数の各けたの和、CD の長さの秒数、トラックの数から作る。
 */
export function cddbDiscId({ offsets, leadout }: Toc): string {
  const digitSum = (value: number) =>
    String(value)
      .split("")
      .reduce((sum, digit) => sum + Number(digit), 0);
  const sum = offsets.reduce((total, offset) => total + digitSum(seconds(offset)), 0);
  const length = seconds(leadout) - seconds(offsets[0]);
  // ビット演算は符号付き 32bit になるので、>>> 0 で符号なしに戻す。
  const id = (((sum % 0xff) << 24) | (length << 8) | offsets.length) >>> 0;
  return id.toString(16).padStart(8, "0");
}

/** cddb query の cmd= に書くもの (空白で区切る。URL にするときに + になる)。 */
export function queryCommand(toc: Toc): string {
  return [
    "cddb query",
    cddbDiscId(toc),
    toc.offsets.length,
    ...toc.offsets,
    seconds(toc.leadout),
  ].join(" ");
}

/** cddb read の cmd= に書くもの。 */
export function readCommand({ category, discId }: CddbMatch): string {
  return `cddb read ${category} ${discId}`;
}

/**
 * cddb query の答えを読む。200 はぴったり 1 件、210 はぴったり何件か、211 はだいたい合う何件か。
 * それ以外 (202 は見つからない) は空。
 */
export function parseQuery(text: string): CddbMatch[] {
  const lines = text.split(/\r?\n/);
  const code = lines[0]?.slice(0, 3);
  const parse = (line: string): CddbMatch | undefined => {
    const match = /^(\S+)\s+([0-9a-f]{8})\s+(.*)$/i.exec(line.trim());
    return match ? { category: match[1], discId: match[2], title: match[3] } : undefined;
  };
  if (code === "200") {
    const found = parse(lines[0].slice(4));
    return found ? [found] : [];
  }
  if (code !== "210" && code !== "211") return [];
  const matches: CddbMatch[] = [];
  for (const line of lines.slice(1)) {
    if (line.trim() === ".") break;
    const found = parse(line);
    if (found) matches.push(found);
  }
  return matches;
}

/**
 * cddb read の答え (xmcd の形) を読む。DTITLE は "アーティスト / アルバム"。
 * 長い値は同じ鍵の行に分かれて続くので、つなげる。読めなければ undefined。
 */
export function parseRead(text: string): CddbEntry | undefined {
  const lines = text.split(/\r?\n/);
  if (lines[0]?.slice(0, 3) !== "210") return undefined;
  const values = new Map<string, string>();
  for (const line of lines.slice(1)) {
    if (line.trim() === ".") break;
    if (line.startsWith("#")) continue;
    const at = line.indexOf("=");
    if (at < 0) continue;
    const key = line.slice(0, at);
    values.set(key, (values.get(key) ?? "") + line.slice(at + 1));
  }
  const title = values.get("DTITLE")?.trim();
  if (!title) return undefined;
  const split = title.indexOf(" / ");
  const artist = split < 0 ? title : title.slice(0, split).trim();
  const album = split < 0 ? title : title.slice(split + 3).trim();
  const tracks: string[] = [];
  for (let index = 0; values.has(`TTITLE${index}`); index++) {
    tracks.push(values.get(`TTITLE${index}`)!.trim());
  }
  return { artist, album, tracks };
}

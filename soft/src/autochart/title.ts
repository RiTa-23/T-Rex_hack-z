// 曲のファイルの名前から、札に出す曲の名前を作る。

/** 曲の名前は、ファイルの名前から拡張子を除いたもの。長すぎると札からはみ出すので切る。 */
const MAX_TITLE_LENGTH = 16;

/**
 * "my song.mp3" → "my song"。
 * Mac の音楽 CD の曲は "01 曲名.aiff" のようにトラック番号が付くので、AIFF のときだけ先頭の番号を除く。
 */
export function titleOf(fileName: string): string {
  let title = fileName.replace(/\.[^.]+$/, "").trim();
  if (/\.aif[fc]?$/i.test(fileName)) title = title.replace(/^\d{1,2}[\s.\-_]+(?=\S)/, "");
  return clipTitle(title);
}

/** 札に出す曲の名前にする。空なら決まった名前に、長すぎたら切る。 */
export function clipTitle(title: string): string {
  const trimmed = title.trim() || "じぶんの きょく";
  return trimmed.length > MAX_TITLE_LENGTH ? `${trimmed.slice(0, MAX_TITLE_LENGTH)}…` : trimmed;
}

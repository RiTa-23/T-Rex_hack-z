import type { Song } from "#/score/chart";

// 持ち込んだ曲から作った曲 (じぶんの きょく)。曲を選ぶ画面で作り、/play で遊ぶ。
// 曲のファイルは端末の中だけで使う。どこにも送らず、ページを読み込み直すと消える。

/** 作った曲の id。URL の ?song= にこれが入っていたら、ここに置いた曲で遊ぶ。 */
export const CUSTOM_SONG_ID = "custom";

let current: Song | undefined;

/** いま作ってある曲。まだ作っていないか、読み込み直して消えていたら undefined。 */
export function getCustomSong(): Song | undefined {
  return current;
}

/** 作った曲を置く。前の曲があれば、そのファイルの URL (blob:) は手放す。 */
export function setCustomSong(song: Song): void {
  if (current && current.music !== song.music) URL.revokeObjectURL(current.music);
  current = song;
}

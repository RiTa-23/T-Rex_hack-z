import { song12345 } from "#/score/12345";
import { burningHeart } from "#/score/burning-heart";
import type { Song } from "#/score/chart";
import { CUSTOM_SONG_ID, getCustomSong } from "#/score/custom-song";
import { shiningStar } from "#/score/shining-star";

/** 遊べる曲。曲を選ぶ画面には、この順に左から並べる。曲を指定せずに /play を開いたときは、先頭の曲になる。 */
export const SONGS: readonly Song[] = [shiningStar, burningHeart, song12345];

export const DEFAULT_SONG = SONGS[0];

/** URL の ?song=。曲の id のどれかか、持ち込んだ曲 (CUSTOM_SONG_ID) のときだけ持つ。 */
export type SongSearch = { song?: string };

export function readSong(search: Record<string, unknown>): SongSearch {
  // ?song=12345 のような数字は、ルーターが数値として読む。
  const song = typeof search.song === "number" ? String(search.song) : search.song;
  if (song === CUSTOM_SONG_ID) return { song };
  return SONGS.some(({ id }) => id === song) ? { song: song as string } : {};
}

/** ?song= の曲。指定がないか、持ち込んだ曲が消えていたら先頭の曲。 */
export function findSong({ song }: SongSearch): Song {
  if (song === CUSTOM_SONG_ID) return getCustomSong() ?? DEFAULT_SONG;
  return SONGS.find(({ id }) => id === song) ?? DEFAULT_SONG;
}

/** 持ち込んだ曲で遊ぼうとしているのに、その曲がもうないか。ページを読み込み直すと、作った曲は消える。 */
export function isCustomSongMissing({ song }: SongSearch): boolean {
  return song === CUSTOM_SONG_ID && !getCustomSong();
}

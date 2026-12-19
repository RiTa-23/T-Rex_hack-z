import { song12345 } from "#/score/12345";
import { burningHeart } from "#/score/burning-heart";
import type { Song } from "#/score/chart";
import { shiningStar, shiningStarShort } from "#/score/shining-star";
import { isMySongId } from "#/my-songs/id";

/** 遊べる曲。曲を選ぶ画面には、この順に左から並べる。曲を指定せずに /play を開いたときは、先頭の曲になる。 */
export const SONGS: readonly Song[] = [shiningStar, shiningStarShort, burningHeart, song12345];

export const DEFAULT_SONG = SONGS[0];

/** URL の ?song=。用意してある曲の id か、じぶんの曲の id (my-…) のときだけ持つ。 */
export type SongSearch = { song?: string };

export function readSong(search: Record<string, unknown>): SongSearch {
  // ?song=12345 のような数字は、ルーターが数値として読む。
  const song = typeof search.song === "number" ? String(search.song) : search.song;
  if (isMySongId(song)) return { song };
  return SONGS.some(({ id }) => id === song) ? { song: song as string } : {};
}

/** ?song= の、用意してある曲。指定がなければ先頭の曲。じぶんの曲は端末から読み込むので、ここでは扱わない。 */
export function findSong({ song }: SongSearch): Song {
  return SONGS.find(({ id }) => id === song) ?? DEFAULT_SONG;
}

import type { PartId } from "#/config";
import { toTimeline, type IReadonlyTimeline, type ITimelineEntry } from "#/timeline/timeline";

// 曲と譜面の決まりごと。曲ごとのファイル (shining-star.ts など) は、この形で曲と譜面を書く。
//
// 譜面は 4/4 拍子。1 行の文字列が 1 小節。8 文字で、1 文字が 8 分音符 1 つぶん。x で叩き、. は休み。
// 左から 1 拍目の表、1 拍目の裏、2 拍目の表……と並ぶ。見やすいように半分で空白を入れてよい。

/** 譜面のひとまとまり。どのパートも同じ小節の数だけ書く。 */
export type Section = { name: string; bars: Record<PartId, string[]> };

/**
 * 曲の音から測った調子。背景の絵を選ぶのに使う (src/score/scenes.ts)。
 * じぶんの曲は取り込むときに測る。用意してある曲は、同じ測り方で出した値を書いておく (src/autochart/compare.test.ts が確かめる)。
 */
export type Tone = {
  /** 小節ごとの音の大きさ。いちばん大きい小節を 9 とした 0〜9 の数字を、小節の数だけ並べる。 */
  loudness: string;
  /** 低い音と高い音の強さ。全帯域の平均を 1 とした比。 */
  low: number;
  high: number;
};

export type Song = {
  /** URL の ?song= に書く名前。半角の英数字と - だけにする。 */
  id: string;
  /** 曲を選ぶ画面に出す名前。 */
  title: string;
  /** 作者。魔王魂の曲は、利用ルールにあわせて「魔王魂」と書く。 */
  artist: string;
  /** 曲のファイルの URL。 */
  music: string;
  /** 曲ごとの大きさの違いをならす倍率。MUSIC.volume に掛ける。 */
  gain: number;
  bpm: number;
  /** 曲のファイルの頭から、最初の小節の頭までのミリ秒。曲に合わせて譜面全体をずらすときは、ここを変える。 */
  firstBarMs: number;
  sections: Section[];
  /** 音を測っていない曲には書かない。そのときの背景は、昼の陸の、色のうすい絵になる。 */
  tone?: Tone;
};

/** 1 小節に入る 8 分音符の数。 */
export const STEPS_PER_BAR = 8;

/** じぶんの曲の作者の欄に書くことば。 */
export const MY_SONG_ARTIST = "じぶんで いれた きょく";

/** 画面に「音楽：〜」を出す曲か。じぶんで入れた曲は作者がいないので出さない。 */
export function showsArtist({ artist }: Song): boolean {
  return artist !== MY_SONG_ARTIST;
}

/** プレイ画面の案内の札の下に書く、曲の名前と作者。じぶんの曲は名前だけ。 */
export function creditOf(song: Song): string {
  const name = `きょく: ${song.title}`;
  return showsArtist(song) ? `${name} (音楽：${song.artist})` : name;
}

/** 1 拍のミリ秒。 */
export function beatMs(song: Song): number {
  return 60_000 / song.bpm;
}

// 全パートを 1 本にまとめた譜面。startMs は曲を流し始める時刻。
export function createScore(song: Song, startMs = 0): IReadonlyTimeline<PartId> {
  const stepMs = beatMs(song) / 2;
  const entries: ITimelineEntry<PartId>[] = [];
  // 誤差が積もらないよう、時刻は頭からの 8 分音符の数で毎回求める。
  let sectionStep = 0;
  for (const { bars } of song.sections) {
    for (const [part, lines] of Object.entries(bars) as [PartId, string[]][]) {
      for (const [index, mark] of toSteps(lines).split("").entries()) {
        if (mark !== "x") continue;
        const time = startMs + song.firstBarMs + (sectionStep + index) * stepMs;
        entries.push({ time, value: part });
      }
    }
    sectionStep += bars.taiko.length * STEPS_PER_BAR;
  }
  return toTimeline(entries);
}

/** 小節の並びを、見やすさのための空白を除いて 1 本の文字列につなぐ。 */
export function toSteps(bars: string[]): string {
  return bars.join("").replaceAll(" ", "");
}

/** 同じ小節の並びを times 回くり返す。 */
export function repeat(times: number, bars: string[]): string[] {
  return Array.from({ length: times }, () => bars).flat();
}

import type { PartId } from "#/config/parts";

// 曲を選ぶ画面 (/songs)。

/**
 * 曲を選ぶ画面。楽器を叩いて選ぶ。左はしの楽器で左の曲へ、右はしの楽器で右の曲へ動き、decide で決める。
 * 決めると「これで あそぶ?」と聞くので、もう一度 decide で始め、cancel で選び直す。選んでいるあいだの cancel は、前の画面に戻る。
 * キーボードの ← → Enter Escape と、クリックでも選べる。
 */
export const SONG_SELECT = {
  title: "きょくを えらぼう!",
  prev: "taiko",
  next: "triangle",
  decide: "handbell",
  cancel: "castanets",
  /** 決めたあとに聞くことば。曲の名前のうしろに続ける。 */
  confirm: "で あそぶ?",
  /** 曲のテンポ (BPM) が upTo より遅ければ、その label で速さを書く。上から順に見る。 */
  speeds: [
    { upTo: 110, label: "ゆっくり" },
    { upTo: 150, label: "ふつう" },
    { upTo: Infinity, label: "はやい" },
  ],
} as const satisfies {
  prev: PartId;
  next: PartId;
  decide: PartId;
  cancel: PartId;
  [key: string]: unknown;
};

/** 本の表紙。color は表紙の色、motif はその色を濃くして描く絵、lines は題名を折り返す位置。曲の id で引き、載っていない曲は DEFAULT_COVER にする。 */
export type CoverMotif = "star" | "shooting-star" | "heart" | "steps";
export type Cover = { color: string; motif?: CoverMotif; lines?: readonly string[] };

export const DEFAULT_COVER: Cover = { color: "var(--color-white)" };

export const SONG_COVERS: Record<string, Cover> = {
  "shining-star": { color: "#f6dc8c", motif: "star", lines: ["シャイニング", "スター"] },
  "shining-star-short": {
    color: "#b4cde3",
    motif: "shooting-star",
    lines: ["みじかい", "シャイニング", "スター"],
  },
  "burning-heart": { color: "#f2aa98", motif: "heart", lines: ["バーニング", "ハート"] },
  "12345": { color: "#c4dcae", motif: "steps" },
};

/**
 * 曲を選ぶ画面で、選んでいる曲の聞きどころ (サビのあたり) を流す。
 * 聞きどころは曲ごとに手で決めず、波形から「音の大きい状態が続くところ」を探す (song-select/highlight.ts)。
 */
export const SONG_PREVIEW = {
  /** 流す長さのミリ秒。流し終えたら頭から繰り返す。 */
  lengthMs: 20_000,
  /** 入りと終わりで音量をなめらかに変えるミリ秒。 */
  fadeMs: 800,
  /** 札を動かしてから流し始めるまでのミリ秒。素早く動かしたときに次々鳴らないよう、止まるのを待つ。 */
  delayMs: 500,
  /** 別の曲に切り替えるときや画面を離れるときに、前の曲を消すミリ秒。 */
  stopMs: 250,
  /** 音の大きさ。楽器を叩くと音が鳴るので、遊ぶときの曲 (MUSIC.volume) と同じくらい小さくする。曲ごとの gain も掛ける。 */
  volume: 0.32,
  /** 曲の頭からこの割合までは聞きどころとして選ばない。出だしは盛り上がる前のことが多いため。 */
  skipRatio: 0.15,
  /** 音の大きさを測る区間のミリ秒。 */
  frameMs: 100,
  /** これより小さい音 (dBFS) は、この大きさとみなす。無音の区間で平均が引っぱられすぎないため。 */
  floorDb: -60,
  /**
   * 盛り上がりの入りを選ぶための重み。聞きどころの頭の riseMs と、その直前の riseMs の大きさ (dB) の差にこれを掛けて足す。
   * 大きな音が長く続く曲で、途中からではなく、大きくなったところから流すため。
   */
  riseWeight: 0.5,
  riseMs: 4000,
  /** 読み込んで切り出した曲を、いくつまで覚えておくか。切り出した長さだけ持つので、1 曲で数 MB。 */
  cacheSize: 8,
} as const;

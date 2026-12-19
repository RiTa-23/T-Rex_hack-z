import type { PartId } from "#/config/parts";

// 曲を選ぶ画面 (/)。

/**
 * 画面のいちばん上に出すロゴ。手書きの 2 枚 (src/assets/logo) を swapMs ごとに入れ替える。
 * width と height は絵の大きさ (px) で、縦横比を決めるのに使う。
 */
export const LOGO = { name: "てくい おんがくたい", swapMs: 1400, width: 869, height: 371 } as const;

/**
 * 曲を選ぶ画面。楽器を叩いて選ぶ。左はしの楽器で左の曲へ、右はしの楽器で右の曲へ動き、decide で決める。
 * 決めると「これで あそぶ?」と聞くので、もう一度 decide で始め、cancel で選び直す。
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

// タイトル画面 (/)。

/**
 * ロゴ。手書きの 2 枚 (src/assets/logo) を swapMs ごとに入れ替える。
 * width と height は絵の大きさ (px) で、縦横比を決めるのに使う。
 */
export const LOGO = { name: "てくい おんがくたい", swapMs: 1400, width: 869, height: 371 } as const;

/**
 * タイトル画面。楽器のどれかを叩くと、startMs だけ待ってから曲を選ぶ画面 (/songs) に進む。
 * 待つのは、叩いた楽器の音を鳴らしきるため。
 */
export const TITLE = { prompt: "がっきを たたいて はじめよう!", startMs: 450 } as const;

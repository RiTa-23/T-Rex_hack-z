// 点数。1 打の点数と、演奏中に出すチーム全体の点数。

/**
 * 1 打の点数。Perfect は「base + コンボのボーナス」で、ほかの判定はその rate 倍。
 * コンボはパートごとに数え、Miss と Pass で途切れる。途切れたらボーナスも 0 に戻る。
 */
export const POINTS = {
  base: 10,
  /** every コンボごとに、1 打の点数が add ずつ増える。増えるのは max まで。 */
  comboBonus: { every: 5, add: 2, max: 10 },
  rate: { perfect: 1, good: 0.5 },
} as const;

/** 演奏中に画面のいちばん上へ出す、チーム全体の点数。y は文字の中心の高さ。 */
export const TEAM_POINTS = {
  label: "みんなの スコア",
  unit: "てん",
  y: 38,
  fontSize: 44,
  /** 「みんなの スコア」と数字のあいだ。 */
  gap: 18,
  /** 字を載せる、絵本から浮いた白い札。y を中心に置く。 */
  panel: { width: 600, height: 80 },
} as const;

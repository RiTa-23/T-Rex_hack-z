// レーンとノーツと判定。画面の上から下の順。

/** 上から落ちてくる式の縦レーン。top から bottom まで伸び、下端近くにレセプターがある。 */
export const LANE = {
  top: 76,
  bottom: 760,
  /** 帯の塗りの濃さ。 */
  alpha: 0.45,
  receptor: {
    y: 660,
    radius: 72,
    /** 内側の色の輪。 */
    ringRadius: 45,
    ringWidth: 6,
  },
} as const;

/**
 * 判定ごとの幅。叩いた時刻とノーツの時刻のずれが、前後ともこのミリ秒以内ならその判定になる。
 * perfect は 60fps の 2 フレームぶん。
 */
export const JUDGE_WINDOW_MS = { perfect: 33, good: 120, miss: 200 } as const;

/** レーンを落ちてくるノーツ。 */
export const NOTE = { radius: 45 } as const;

/**
 * 判定が出たときに、レセプターのまわりへ出す演出。輪が広がり、つぶが散り、ことばが浮かぶ。
 * grades のキーは、叩いたときの判定の名前 (HitGrade)。判定の種類を増やしたら、ここにも同じ名前で足す。
 * 叩かれないまま通り過ぎたノーツ (Pass) には何も出さないので、ここにはない。
 */
export const JUDGE_EFFECT = {
  /** 出てから消えるまでのミリ秒。 */
  durationMs: 650,
  /** レセプターから広がる輪。太さは広がる前のもの。 */
  ring: { width: 12 },
  /** 輪と一緒に散るつぶ。 */
  dot: { radius: 11 },
  /** 判定のことば。y は出た瞬間の中心の高さ。 */
  word: {
    y: 540,
    fontSize: 46,
    outlineWidth: 10,
    /** 出た瞬間のふくらみ。from の大きさから始め、演出全体のうち until の割合までにふくらみきる。 */
    pop: { from: 0.6, until: 0.25 },
  },
  grades: {
    // ringScale は輪が広がりきったときの、レセプターに対する大きさ。0 なら輪を出さない。
    // dots はつぶの数、spread はつぶが飛ぶ距離、rise はことばが浮き上がる高さ (負なら沈む)。
    perfect: { word: "ぴったり!", ringScale: 1.9, dots: 10, spread: 170, rise: 70 },
    good: { word: "いいね!", ringScale: 1.5, dots: 6, spread: 130, rise: 50 },
    miss: { word: "おしい…", ringScale: 0, dots: 0, spread: 0, rise: -24 },
  },
} as const;

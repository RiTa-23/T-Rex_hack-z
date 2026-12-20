// レーンとノーツと判定。画面の上から下の順。

/**
 * 上から落ちてくる式の縦レーン。本の上の端から垂れた、しおりのひも。下端近くにレセプターがある。
 * ひもの先は燕尾に切ってあり、両端が bottom まで届き、まん中は notch だけ切れ込む。
 */
export const LANE = {
  /** ノーツが叩く時刻の APPROACH_MS 前に通る高さ。落ちる速さは、ここからレセプターまでの距離で決まる。 */
  top: 76,
  bottom: 792,
  notch: 44,
  /** ひもの上の端。縦に長い画面でも端が見えないよう、画面の外まで伸ばす。 */
  hangFrom: -1080,
  /** ひもの濃さ。下の五線が透ける。 */
  alpha: 0.8,
  /** 両端の縫い目。inset はひもの端からの距離。 */
  stitch: { inset: 14, length: 14, gap: 12, width: 4, alpha: 0.55 },
  /**
   * ノーツと一緒に流れる、小節と拍の縫い目。小節は横の縫い目と両端の玉、拍は両端の玉だけ。
   * inset はひもの端から縫い目の端まで。
   */
  bar: { alpha: 0.5, inset: 38, width: 5, length: 16, gap: 11, knot: 7, beatKnot: 5 },
  receptor: {
    y: 660,
    radius: 68,
    /** 内側の色の輪。 */
    ringRadius: 45,
    ringWidth: 11,
  },
} as const;

/**
 * 判定ごとの幅。叩いた時刻とノーツの時刻のずれが、前後ともこのミリ秒以内ならその判定になる。
 * perfect は 60fps の 2 フレームぶん。
 */
export const JUDGE_WINDOW_MS = { perfect: 33, good: 120, miss: 200 } as const;

/** レーンを落ちてくるノーツ。shadow はひもに落とす影で、y だけ下へずらす。 */
export const NOTE = {
  radius: 46,
  shadow: { y: 5, alpha: 0.2 },
  /**
   * 叩かれないまま通り過ぎたノーツが、ひもの先からまっすぐ落ちる動き。
   * gravity は落ちる勢い (px/ms²)。fade の高さのあいだで、うすくなって消える。
   */
  spill: { gravity: 0.0009, fade: [890, 1040] },
} as const;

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

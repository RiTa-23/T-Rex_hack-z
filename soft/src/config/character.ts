// キャラ。レーンの真下に立つキャラと、跳ねる動き、コンボの数。

/** レーンの真下で、絵本から少し浮いているキャラ。bottom は足元の高さ。影はその下の絵本に落ちる。 */
export const CHARACTER = {
  size: 200,
  bottom: 972,
  /** 足元の影。y は楕円の中心の高さ。 */
  shadow: { y: 1002, radiusX: 72, radiusY: 12, alpha: 0.12 },
} as const;

/** 叩かれたときのキャラの跳ね。跳ねているあいだは叩いたときの絵になる。 */
export const HOP = {
  /** てっぺんの高さ。 */
  height: 70,
  /** 跳ねてから着地するまでのミリ秒。 */
  duration: 260,
  /** てっぺんで縦に伸びる割合。 */
  stretch: 0.03,
  /** てっぺんで足元を軸に傾く角度 (度)。正で右、負で左。 */
  tilt: -8,
  /** てっぺんで全体が大きくなる割合。 */
  grow: 0.05,
  /** てっぺんで影が小さくなる割合。 */
  shadowShrink: 0.3,
} as const;

/** キャラの足元に出すコンボの数。y は文字の中心の高さ。 */
export const COMBO = {
  suffix: "コンボ!",
  /** この数から出す。 */
  showFrom: 2,
  y: 1044,
  fontSize: 40,
  outlineWidth: 10,
  /** 数が増えた瞬間のふくらみ。from の大きさから始め、popMs のミリ秒で落ち着く。milestone はボーナスが上がる節目。 */
  pop: { from: { normal: 0.8, milestone: 1.5 }, popMs: 250 },
} as const;

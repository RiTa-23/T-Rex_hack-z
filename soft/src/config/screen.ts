// 画面全体。設計上の画面の大きさ、配色、書体、背景と楽譜。

/**
 * 設計上の画面。実際の画面には、縦がぴったり収まるように拡大縮小し、横は中央に置く。
 * 中央から safeWidth までの幅は、どんな画面でも切れない。16:10 で見える幅と同じで、これより縦に長い画面では全体を縮める。
 * 切れて困るものは、この幅の中に置く。
 */
export const SCREEN = { width: 1920, height: 1080, safeWidth: 1728 } as const;

/**
 * 絵本ふうの配色。Pixi の画面はここから色を取る。パートの色 (PARTS) とは別で、どのパートの色とも被らせない。
 * HTML の画面は styles.css の @theme の色を使うので、値を変えるときは両方を変える (colors.test.ts が確かめる)。
 */
export const COLORS = {
  /** 生成りの紙。画面の地と、札の色。 */
  paper: 0xfbf3df,
  /** 白い紙。選んでいる札と、プレイ画面の地。 */
  white: 0xfffdf8,
  /** キャラ SVG の線と同じこげ茶。字と枠の色。 */
  ink: 0x3b2a2a,
  /** 朱色。押すボタンと、応援のゲージや丸。 */
  accent: 0xd9533b,
  /** 金色。おうえんパワーと 1 位にだけ使う、ごほうびの色。 */
  gold: 0xffd23f,
} as const;

/** 絵本から浮いているもの (レーン・札) が、絵本に落とす影。y だけ下へずらし、spread の幅でぼかす。 */
export const FLOAT_SHADOW = { y: 14, spread: 26, alpha: 0.2 } as const;

/** こげ茶の輪郭線の太さ。 */
export const OUTLINE_WIDTH = 4;

/** 画面に出す文字の書体。name は同梱している「じゆうちょうフォント」で、src/assets/fonts に置いてある。 */
export const FONT = { name: "Jiyucho" } as const;

/** 手前ほど優先する。同梱の書体を読み込めなかったときと、入っていない字は、次の書体で出す。 */
export const FONT_FAMILY = `"${FONT.name}", "Hiragino Maru Gothic ProN", "BIZ UDPGothic", "Yu Gothic UI", sans-serif`;

/**
 * SVG をテクスチャにするときの大きさ。
 * SVG は viewBox だけで寸法を持たないので、それぞれの viewBox と同じ値を書く。
 */
export const TEXTURES = {
  character: { width: 240, height: 240 },
  /** 拡大してもぼやけないよう、何倍の解像度でラスタライズするか。 */
  resolution: 2,
} as const;

/**
 * プレイ画面の背景。白い紙に、曲の音から作った波を敷いてアイテムを置き、その上に楽譜を載せる。
 * 波とアイテムは曲の場面ごとに替わる。決め方は src/score/scenes.ts と src/score/waves.ts。
 */
export const BACKGROUND = {
  /** 紙の色。 */
  paper: COLORS.white,
  wave: {
    /** 色のあざやかさと、見た目の明るさ。0 から 1。色相は場面ごとに、場面の seed から決める。 */
    saturation: 0.64,
    brightness: 0.6,
    /** 波の枚数のいちばん多いとき。音がいちばん細かく上下する場面で、この枚数になる。 */
    maxCount: 8,
    /** 曲の中で音がいちばん大きい場面で、波が画面の高さのどこまで届くか。1 でいちばん上。 */
    reach: 0.95,
    /** 音がいちばん大きい場面の、波が全部重なるところの濃さ。1 で波の色そのまま、0 で紙だけ。 */
    density: 0.5,
    /** 場面が替わるとき、次の波がすっかり出るまでのミリ秒。 */
    fadeMs: 1500,
  },
  /** 波の上に置くアイテム。絵は src/score/items/、選び方と置き方は src/score/items/place.ts。 */
  item: {
    /** 1 つの場面に置く数。 */
    count: 9,
    /** 場面の色相から、この度数より離れた色相のアイテムは出さない。近いほど出やすい。 */
    hueReach: 45,
    /** 横の置き場所を、等間隔からどれだけずらすか。0 でずらさず、1 でとなりの置き場所の手前まで。 */
    jitter: 0.6,
    /** 絵の 1 辺を、波 1 枚ぶんの高さの何倍にするか。ただし minSize から maxSize までに収める。 */
    bandScale: 0.9,
    minSize: 130,
    maxSize: 200,
    /** 何倍の解像度でラスタライズするか。 */
    resolution: 2,
  },
  /** 曲を場面に分けるときの決まり。 */
  scene: {
    /** 場面 1 つぶんの小節の目安。曲の小節の数をこれで割って、場面の数を決める。 */
    barsPerScene: 12,
    /** 叩き方の変わり目を探すとき、前と後のそれぞれ何小節をくらべるか。 */
    compareBars: 4,
    /** Section の頭を境目に選びやすくする点。変わり目の強さは、曲の中でいちばん強いところを 1 とする。 */
    sectionBonus: 0.5,
    /** Section の頭から phraseBars 小節ごとの頭を、境目に選びやすくする点。 */
    phraseBars: 4,
    phraseBonus: 0.25,
    /** 等分したときの境目から離れるほど引く点。動かせる幅の端で、この点だけ引く。 */
    driftPenalty: 0.5,
  },
} as const;

/**
 * 背景の楽譜。五線譜を画面いっぱいに並べ、演奏中に叩いたところへ印を置いていく。
 * 横は拍で決まっていて、1 段に barsPerRow 小節、1 ページに rows 段。
 * ページが埋まると、印を消して左上からまた並べる。
 */
export const SHEET = {
  barsPerRow: 4,
  rows: 4,
  /** 段の左端と右端の x。 */
  x: [110, 1810],
  /** 1 段目のいちばん上の線の y。rowGap は段と段の間、lineGap は線と線の間。 */
  top: 150,
  rowGap: 240,
  lineGap: 36,
  /** 五線と小節線。 */
  /** えんぴつで引いたような線。wobble は線のゆれの幅、step はゆれの細かさ。 */
  line: { color: COLORS.ink, alpha: 0.22, width: 2.6, wobble: 2, step: 170 },
  /** うまく叩けたときの花が、レセプターから五線の上へ飛んでいく動き。arc は途中で浮き上がる高さ。 */
  fly: { ms: 700, arc: 60 },
  /** ページが替わるとき、前のページの印が消えるまでのミリ秒。 */
  turnMs: 600,
  /** 印が出た瞬間のふくらみ。from の大きさから始め、popMs のミリ秒でふくらみきる。 */
  pop: { from: 0.2, popMs: 320 },
  /** 花と点のまわりにつけるふち。レーンの上でも見えるよう、白くする。 */
  rim: { color: 0xffffff, width: 3 },
  /** うまく叩けたときの花。radius は全体の半径。 */
  flower: { radius: 17, center: 0xfff3c4 },
  /** うまく叩けなかったときの点。 */
  dot: { radius: 5 },
} as const;

/**
 * 紙の上をゆっくり流れる、もや。曲を選ぶ画面の地に敷く。
 * colors は地の色と、その上に重ねる 3 つのもやの色。地と同じ系統の色にして、字や札の邪魔をしない。
 */
export const HAZE = {
  colors: [COLORS.paper, 0xf0dfbf, COLORS.white, 0xf5d8c2],
  /** もやの細かさ。大きいほど細かい。 */
  scale: 1.5,
  /** 流れる速さ。 */
  speed: 0.05,
  /** もやのうねりの強さ。 */
  warp: 2.2,
  /** 紙の目のざらつきの濃さ。 */
  grain: 0.035,
  /** 描く解像度の上限 (devicePixelRatio)。ぼんやりした絵なので、高くしても変わらない。 */
  maxResolution: 1.5,
} as const;

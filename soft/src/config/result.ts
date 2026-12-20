import { COLORS } from "#/config/screen";

/**
 * リザルト。「おしまい!」のあとに、プレイ画面をまるごと覆って出す。出したままにする。
 * 上に「ゲームクリア!」とチームの点、下にキャラ、その頭の上にパートごとの点とさいこうコンボと判定の割合、右上に応援のランキング。
 * 大きさと間隔は、設計上の画面 (SCREEN) の px。キャラとその頭の上のものは、DANCE.zoom 倍に寄って出す。
 * 点はどれも 0 から数え上がり、countBeats 拍 (DANCE の拍) で届く。はじめはゆっくりで、だんだん速くなる。
 * 速くなる度合いは、たたけた率が高いほど強い。countPower は、率が 0 のときと 1 のときの指数 (1 なら同じ速さ)。
 */
export const RESULT = {
  /** 画面全体に敷く下地。画面の center を中心に、inner から outer へ楕円に広がる。 */
  backdrop: { inner: COLORS.white, outer: COLORS.paper, center: { x: 0.5, y: 0.35 } },
  ink: COLORS.ink,
  countBeats: 4,
  countPower: [1, 3],
  /** 点が届いたときに出す。 */
  title: { text: "ゲームクリア!", y: 120, fontSize: 84, outlineWidth: 12, fill: COLORS.gold },
  score: { label: "スコア: ", y: 280, fontSize: 150, outlineWidth: 18 },
  /**
   * 曲を選ぶ画面へ戻るのは、全パートが叩いたときか、Esc を押したとき。
   * リザルトが出てから waitMs が過ぎるまでは戻らず、それより前に叩いたぶんも数えない。
   */
  back: { waitMs: 2700 },
  /**
   * 演奏した楽譜を印刷する画面 (/sheet) の QR。画面の左上に、右上のランキングと向かい合わせに出す。下はパートの点、右はチームの点にかからない大きさにする。
   * x は札の中央、y は札の上端。size は QR の一辺で、読み取りに要るまわりの余白も含む。label の y は札の上端から文字の中心まで。
   */
  sheetCode: {
    x: 266,
    y: 53,
    panel: { width: 320, height: 328, radius: 28 },
    size: 278,
    label: { text: "えんそうの がくふ", y: 22, fontSize: 22 },
  },
  /** 戻り方の案内。リザルトが出てから afterMs 後に、画面の下に出す。 */
  next: {
    text: "がっきを たたいて つぎへ!",
    y: 1046,
    fontSize: 40,
    outlineWidth: 10,
    afterMs: 3600,
  },
  /** キャラの絵の大きさ。足元は、プレイ画面と同じ CHARACTER.bottom に置く。 */
  character: { size: 200 },
  /**
   * 戻るために叩いたパートに出す印 (始めるときの READY_MARK と同じもの)。
   * x と y は、キャラの足元の中央から印の中心まで。scale 倍の大きさにする。キャラが跳ねても動かない。
   */
  ready: { x: 75, y: -45, scale: 0.7 },
  /**
   * キャラの頭の上に出す、そのパートの点。gap は絵の上端からのすき間。キャラが跳ねても動かない。左端を partStats の行とそろえる。
   * 数えながら、画面の上で rise だけ上がる。
   */
  partPoints: { gap: 20, fontSize: 48, outlineWidth: 10, rise: 270 },
  /**
   * 点が上がっていったあとに残す、さいこうコンボと判定ごとの割合。上から、さいこうコンボ・判定の順に並べる。
   * 行は名前と値に分け、どちらも左をそろえる。
   * 点が上がる道のりを同じ間隔に割って置き、点が通りすぎた行から出す。
   * fontSize はさいこうコンボの、judgeFontSize は判定の行の文字の大きさ。
   * left と valueLeft は列の中央から名前と値の左端まで、margin は頭の上 (点の出はじめの位置) に空けるすき間。
   */
  partStats: {
    combo: "さいこうコンボ",
    left: -95,
    valueLeft: 70,
    margin: 24,
    fontSize: 22,
    judgeFontSize: 18,
  },
  /**
   * 会場の応援のランキング。誰かにおうえんポイントがあるときだけ、画面の右上に出す。
   * x は札の中央、y は札の上端。札の中の大きさと間隔は、scale 倍にして出す。
   * 高さは行の数で決まる。名前が長くて nameMaxWidth を超えたら、文字を縮めて収める。
   */
  ranking: {
    x: 1631,
    y: 53,
    scale: 1.375,
    title: { text: "おうえん ありがとう！", y: 26.8, fontSize: 20.8 },
    width: 266,
    paddingX: 24,
    paddingBottom: 11.6,
    radius: 22.4,
    color: COLORS.white,
    rows: { y: 62, pitch: 24, fontSize: 16, nameMaxWidth: 150 },
  },
} as const;

/**
 * リザルトでキャラが踊る動き。拍は bpm で数え、リザルトが出た瞬間が 0 拍め。
 * ふだんは 1 拍に 1 歩の足踏み (step) を続け、jumpBeat 拍めに 1 回だけ跳ねる。
 * 割合で書いた 2 つ組は、チームのたたけた率が 0 のときと 1 のときの値。
 */
export const DANCE = {
  bpm: 132,
  /** 点を数えおえて (RESULT.countBeats)、1 拍おいてから跳ねる。 */
  jumpBeat: 5,
  /** キャラに寄る倍率。足元の高さと画面の中央は動かさずに、キャラの並びを大きくする。 */
  zoom: 1.25,
  /** 足踏み。height だけ跳ね、tilt 度だけ左右交互に傾き、着地で squash の割合だけつぶれる。 */
  step: { height: 14, tilt: 6, squash: 0.07 },
  /** 跳ねる前のため。beats 拍かけて、squash の割合までしゃがむ。 */
  crouch: { beats: 0.1, squash: [0.12, 0.32] },
  /** 跳ね。1 拍で跳んで降りる。着地で landSquash の割合だけつぶれる。 */
  jump: { height: [40, 150], tilt: -8, landSquash: [0.15, 0.4] },
  /** 浮いているあいだ、縦に伸びて横に細くなる割合。 */
  stretch: { tall: 0.12, thin: 0.06 },
  /**
   * フルコンボのパート。jump の heightScale 倍まですばやく上がり、てっぺんにとどまって turns 回まわる。
   * up と down は上がりと落ちにかける割合、spin はまわり始めと終わり。どれも跳ねの長さに対する割合。
   */
  fc: { heightScale: 1.75, turns: 1, up: 0.2, down: 0.3, spin: [0.06, 0.74] },
  /**
   * オールパーフェクトのパート。beats 拍のあいだ飛ぶ。ほかのパートが着地する拍でまわりおえてピタッと止まり、
   * 空中にとどまってから、拍の頭に着地する。まわりながら grow 倍まで大きくなり、stopTilt 度だけ傾いて止まる。
   */
  ap: {
    height: 390,
    beats: 2,
    turns: 4,
    up: 0.15,
    down: 0.1,
    spin: [0.03, 0.5],
    landSquash: 0.45,
    grow: 1.35,
    stopTilt: 10,
  },
} as const;

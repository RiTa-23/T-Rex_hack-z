import { COLORS } from "#/config/screen";

// リザルト。曲が終わったあとに、プレイ画面をまるごと覆って出す。

// 2 つの色を混ぜる。ratio が 1 なら color、0 なら base。styles.css の color-mix(in srgb, …) と同じ混ぜ方。
function mix(color: number, ratio: number, base: number) {
  const channel = (shift: number) =>
    Math.round(((color >> shift) & 0xff) * ratio + ((base >> shift) & 0xff) * (1 - ratio)) << shift;
  return channel(16) | channel(8) | channel(0);
}

// styles.css の @theme にある、まぜて作る色と同じもの。HTML の画面 (曲を選ぶ画面など) と色をそろえる。
/** 札の下に落とす、うすい影。 */
const SHADE = mix(COLORS.ink, 0.22, COLORS.paper);
/** 金色をうすめた地の色。 */
const GOLD_SOFT = mix(COLORS.gold, 0.45, COLORS.white);
const GOLD_PALE = mix(COLORS.gold, 0.2, COLORS.white);

/**
 * リザルト。「おしまい!」のあとに、プレイ画面をまるごと覆って出す。出したままにする。
 * 上から、見出し・お祝いのことば・チームの点数の札・キャラと楽器ごとの札・応援のランキング・戻る案内を縦に積む。
 * 積んだ全体を area の上下のあいだの中央に置くので、ランキングや達成の印が出ると、そのぶん全体が上にずれる。
 * 大きさと間隔は、設計上の画面 (SCREEN) の px。色は絵本ふうの配色 (COLORS) と、それをまぜた色だけを使う。
 */
export const RESULT = {
  /** true のあいだは、キャラだけをプレイ画面と同じ位置に出す。ほかは作ってあるが見せない。 */
  charactersOnly: true as boolean,
  /** 画面全体に敷く下地。画面の center を中心に、inner から outer へ楕円に広がる。 */
  backdrop: { inner: COLORS.white, outer: COLORS.paper, center: { x: 0.5, y: 0.35 } },
  /** 中身を置く範囲の上端と下端。 */
  area: { top: 53, bottom: 1048 },
  /** 文字の色。strong は点数などの数字。 */
  ink: COLORS.ink,
  strong: COLORS.accent,
  /** 見出し。y は、積んだ全体の上端から文字の中心まで (header の中はどれも同じ)。 */
  heading: { text: "♪ えんそう おつかれさま ♪", y: 18, fontSize: 24, color: COLORS.accent },
  /**
   * お祝いのことば (controller/result-praise.ts)。達成したときと、よく叩けたときは、色を変えてゆっくり拡大縮小する。
   * scale まで halfMs かけて大きくなり、同じ時間で戻る。maxWidth を超えたら、文字を縮めて収める。
   */
  praise: {
    y: 80.6,
    fontSize: 52.8,
    maxWidth: 1700,
    celebrate: { color: COLORS.accent, scale: 1.035, halfMs: 1400 },
  },
  /** チーム全体の点数の札。幅は中身に合わせる。textY は札の中心から文字の中心まで。gaps は数字の左と右のすき間。 */
  total: {
    y: 166.5,
    height: 69,
    radius: 32,
    paddingX: 22.4,
    color: COLORS.white,
    shadow: { color: SHADE, y: 3 },
    fontSize: 24,
    textY: 3.5,
    points: { y: -1.5, fontSize: 38.4, color: COLORS.accent, gaps: [21, 14] },
  },
  /** header の高さ。ここから下にキャラの列を置く。 */
  headerHeight: 215,
  /**
   * キャラと楽器ごとの札の列。左から PARTS の順に、pitch の間隔で並べて中央に寄せる。
   * 列ごとに、上から「いちばん!」の札・キャラ・楽器の札。列はゆっくり上下に揺れる。
   */
  parts: {
    pitch: 279,
    /** 揺れ。rise だけ浮いて tilt 度だけ傾き、halfMs かけて行き、同じ時間で戻る。列ごとに delayMs ずつ遅らせる。 */
    bob: { rise: 8, tilt: 1, halfMs: 1800, delayMs: 120 },
    /** 揺れの中心。列の上端からの高さ。 */
    pivotY: 215,
    /** 「いちばん!」の札。いちばん点の高かったパートに出す。y は列の上端から札の中心まで。 */
    winner: {
      text: "いちばん！",
      y: 17.5,
      width: 116,
      height: 33,
      fontSize: 16,
      color: GOLD_SOFT,
      border: { color: COLORS.ink, width: 2 },
      shadow: { color: SHADE, y: 3 },
      ink: COLORS.ink,
    },
    /** キャラ。top は列の上端から絵の上端まで。いちばんのパートは叩いたときの絵にして、winnerScale 倍にする。 */
    character: { top: 34, size: 200, winnerScale: 1.08 },
    /**
     * いちばんのパートの飾り。どれもキャラの絵の左上を原点に置く。
     * halo は後光で、破線で縁取った楕円。scale まで大きくなりながら alpha まで薄くなる。
     * crown は王冠。x と y は中心。sparkles はきらきらで、rise だけ浮きながら大きく薄くなる。
     */
    halo: {
      x: 10,
      y: 26,
      width: 180,
      height: 166,
      inner: GOLD_PALE,
      outer: GOLD_SOFT,
      /** 中心から inner の色のままの範囲と、outer の色になりきるところ。楕円の中心から角までの長さに対する割合。 */
      stops: [0.3, 0.72],
      border: { color: COLORS.gold, width: 3, dash: [7, 4] },
      pulse: { scale: 1.06, alpha: 0.7, halfMs: 2000 },
    },
    crown: {
      x: 100,
      y: 9.75,
      scale: 0.75,
      angle: -12,
      fill: COLORS.gold,
      line: COLORS.ink,
      jewel: COLORS.accent,
      shadow: { color: COLORS.white, y: 2 },
    },
    sparkles: {
      fontSize: 25.6,
      twinkle: { rise: 5, scale: 1.18, alpha: 0.6, halfMs: 1300 },
      marks: [
        { text: "✦", x: 19, y: 50, color: COLORS.gold, delayMs: 0 },
        { text: "✦", x: 185, y: 84, color: COLORS.gold, delayMs: 500 },
        { text: "♪", x: 23, y: 150, color: COLORS.accent, delayMs: 250 },
      ],
    },
    /**
     * 楽器ごとの札。枠はパートの色。top は列の上端から札の上端まで。中の y は札の上端から文字の中心まで。
     * 上から、楽器の名前・点・さいこうコンボ・判定ごとの数。フルコンボかオールパーフェクトなら、下に badge の印を足す。
     */
    card: {
      top: 234,
      width: 263,
      height: 196,
      radius: 22.4,
      borderWidth: 4,
      color: COLORS.white,
      shadow: { color: SHADE, y: 4 },
      name: { y: 32, fontSize: 22.4, maxWidth: 233 },
      /** 点と、さいこうコンボの行。数字だけ大きく、色を変える。gap は数字の左右のすき間。 */
      row: { fontSize: 16, strongFontSize: 19.2, gap: 7 },
      points: { y: 67.5, unit: "てん" },
      combo: { y: 99.5, before: "さいこう", after: "コンボ" },
      /** 判定ごとの数。上に破線を引き、ことばの下に数を書く。xs は札の中心からの、perfect・good・miss の列の位置。 */
      judges: {
        line: { y: 123, width: 233, color: SHADE, dash: [3, 3] },
        xs: [-73, 3.5, 76.5],
        word: { y: 143, fontSize: 15.2 },
        count: { y: 167.5, fontSize: 17.5 },
      },
      /** 達成の印。札はこの height ぶん下にのびる。y は札の上端から印の中心まで。 */
      badge: {
        ap: "オールパーフェクト！",
        fc: "フルコンボ！",
        y: 201.8,
        height: 30.4,
        paddingX: 9.6,
        grow: 36,
        fontSize: 16,
        color: GOLD_SOFT,
      },
    },
    /** 列の下に空けるすき間。 */
    marginBottom: 16,
  },
  /**
   * 会場の応援のランキング。誰かにおうえんポイントがあるときだけ、キャラの列の下に出す。
   * 高さは行の数で決まる。y は札の上端から。名前が長くて maxWidth を超えたら、文字を縮めて収める。
   */
  ranking: {
    title: { text: "おうえん ありがとう！", y: 26.8, fontSize: 20.8 },
    marginY: 24,
    width: 266,
    paddingX: 24,
    paddingBottom: 11.6,
    radius: 22.4,
    color: COLORS.white,
    rows: { y: 62, pitch: 24, fontSize: 16, nameMaxWidth: 150 },
  },
  /**
   * 曲を選ぶ画面へ戻る案内。リザルトが出てから waitMs が過ぎるまでは、叩いても戻らない。
   * 戻るのは、曲を選ぶ画面で「もどる」の楽器 (SONG_SELECT.cancel) を叩いたときか、Esc を押したとき。
   * text はその楽器の名前のうしろに続ける。marginTop は上に空けるすき間。
   */
  back: {
    waitMs: 2700,
    text: "で きょくを えらびなおす",
    marginTop: 16,
    height: 50,
    paddingX: 23,
    fontSize: 16,
    color: COLORS.white,
    border: { color: COLORS.ink, width: 2 },
  },
} as const;

/**
 * リザルトでキャラが踊る動き。拍は bpm で数え、リザルトが出た瞬間が 0 拍め。
 * ふだんは 1 拍に 1 歩の足踏み (step) を続け、jumpBeat 拍めに 1 回だけ跳ねる。
 * 割合で書いた 2 つ組は、チームのたたけた率が 0 のときと 1 のときの値。
 */
export const DANCE = {
  bpm: 132,
  /** 点を数えおえて (CLEAR.countBeats)、1 拍おいてから跳ねる。 */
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

/**
 * キャラだけのリザルトに出すことば。キャラの後ろに、画面の中央にそろえて置く。
 * 点はどれも 0 から数え上がり、countBeats 拍 (DANCE の拍) で届く。はじめはゆっくりで、だんだん速くなる。
 * 速くなる度合いは、たたけた率が高いほど強い。countPower は、率が 0 のときと 1 のときの指数 (1 なら同じ速さ)。
 * title は、点が届いたときに出す。
 */
export const CLEAR = {
  countBeats: 4,
  countPower: [1, 3],
  title: { text: "ゲームクリア!", y: 120, fontSize: 84, outlineWidth: 12, fill: COLORS.gold },
  score: { label: "スコア: ", y: 280, fontSize: 150, outlineWidth: 18 },
  /** 戻り方の案内。リザルトが出てから afterMs 後に、画面の下に出す。 */
  next: {
    text: "がっきを たたいて つぎへ!",
    y: 1046,
    fontSize: 40,
    outlineWidth: 10,
    afterMs: 3600,
  },
  /**
   * 曲を選ぶ画面へ戻るために叩いたパートに出す印 (始めるときの READY_MARK と同じもの)。
   * x と y は、キャラの足元の中央から印の中心まで。scale 倍の大きさにする。キャラが跳ねても動かない。
   */
  ready: { x: 75, y: -45, scale: 0.7 },
  /**
   * 応援のランキングを置く、画面の右上。x は札の中央、y は RESULT.ranking の上の余白の上端。
   * scale 倍に大きくして、文字をキャラの上の行と同じくらいの大きさにする。
   */
  ranking: { x: 1631, y: 20, scale: 1.375 },
  /**
   * キャラの頭の上に出す、そのパートの点。gap は絵の上端からのすき間。キャラが跳ねても動かない。左端を partStats の行とそろえる。
   * 数えながら、画面の上で rise だけ上がる。
   */
  partPoints: {
    gap: 20,
    fontSize: 48,
    outlineWidth: 10,
    rise: 270,
  },
  /**
   * 点が上がっていったあとに残す、さいこうコンボと判定ごとの割合。上から、さいこうコンボ・判定の順に並べる。
   * 行は名前と値に分け、どちらも左をそろえる。
   * 点が上がる道のりを同じ間隔に割って置き、点が通りすぎた行から出す。
   * fontSize はさいこうコンボの、judgeFontSize は判定の行の文字の大きさ。
   * left と valueLeft は列の中央から名前と値の左端まで、margin は頭の上 (点の出はじめの位置) に空けるすき間。
   */
  partStats: { left: -95, valueLeft: 70, margin: 24, fontSize: 22, judgeFontSize: 18 },
} as const;

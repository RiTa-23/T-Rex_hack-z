import castanetsHit from "#/assets/characters/castanets-hit.svg";
import castanets from "#/assets/characters/castanets.svg";
import handbellHit from "#/assets/characters/handbell-hit.svg";
import handbell from "#/assets/characters/handbell.svg";
import taikoHit from "#/assets/characters/taiko-hit.svg";
import taiko from "#/assets/characters/taiko.svg";
import triangleHit from "#/assets/characters/triangle-hit.svg";
import triangle from "#/assets/characters/triangle.svg";

// プレイ画面の設定。数値や色を変えたいときは、まずここを見る。
// 座標と大きさはすべて、下の SCREEN (FullHD) の上での px。時間はミリ秒。
//
// 並びは「画面全体 → パート → タイミング → 点数 → レーン → ノーツ → 判定の演出 → キャラ → 案内の文字 → 応援」。
// レーンからキャラまでは画面の上から下の順。案内の文字はそれらすべての手前に重ねる。
// 応援だけは、プレイ画面ではなくスマホで開く画面 (/cheer) の設定。

// ============================================================
// 画面全体
// ============================================================

/**
 * 設計上の画面。実際の画面には、縦がぴったり収まるように拡大縮小し、横は中央に置く。
 * 中央から safeWidth までの幅は、どんな画面でも切れない。16:10 で見える幅と同じで、これより縦に長い画面では全体を縮める。
 * 切れて困るものは、この幅の中に置く。
 */
export const SCREEN = { width: 1920, height: 1080, safeWidth: 1728 } as const;

/** 絵本ふうの配色。紙の生成り色と、キャラ SVG の線と同じこげ茶。 */
export const COLORS = {
  paper: 0xfbf3df,
  ink: 0x3b2a2a,
} as const;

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
 * プレイ画面の背景。白い紙に、曲の調子に合わせた絵をうすく敷き、その上に楽譜を載せる。
 * 絵は舞台 8 通り × 調子 4 通りの 32 枚で、曲の中では同じ舞台の 4 枚を場面ごとに替える。決め方は src/score/scenes.ts。
 */
export const BACKGROUND = {
  /** 紙の色。 */
  paper: 0xfffdf8,
  picture: {
    /** 絵の viewBox と同じ大きさ。 */
    width: 1600,
    height: 900,
    /** 何倍の解像度でラスタライズするか。4 枚を同時に持つので、キャラより控えめにする。 */
    resolution: 1.5,
    /** 絵の濃さ。1 でそのまま、0 で紙だけ。楽譜やノーツが読めるよう、紙の色でうすめる。 */
    strength: 0.5,
    /** 場面が替わるとき、次の絵がすっかり出るまでのミリ秒。 */
    fadeMs: 1500,
  },
  /** 曲全体で決める、絵の舞台。 */
  stage: {
    /** これ以上の速さの曲は、山と風の絵にする。それより遅い曲は丘。 */
    fastBpm: 130,
    /** 低い音の強さ (Tone.low) がこれ以上の曲は、海の絵にする。それより弱い曲は陸。 */
    seaLow: 1.48,
    /** 高い音の強さ (Tone.high) がこれ以上の曲は、昼の絵にする。それより弱い曲は夜。 */
    brightHigh: 0.895,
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
  line: { color: 0xd3cac1, width: 3 },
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

// ============================================================
// パート
// ============================================================

/**
 * 左から順のパート。1 パートにキャラ 1 体とレーン 1 本。key は KeyboardEvent.code。
 * hitImage は叩いたときの絵。image と同じ大きさ・同じ位置で描く。
 */
export const PARTS = [
  { id: "taiko", name: "太鼓", image: taiko, hitImage: taikoHit, color: 0xf2a39b, key: "KeyA" },
  {
    id: "handbell",
    name: "ハンドベル",
    image: handbell,
    hitImage: handbellHit,
    color: 0xf5d07a,
    key: "KeyS",
  },
  {
    id: "castanets",
    name: "カスタネット",
    image: castanets,
    hitImage: castanetsHit,
    color: 0xa9d6a0,
    key: "KeyD",
  },
  {
    id: "triangle",
    name: "トライアングル",
    image: triangle,
    hitImage: triangleHit,
    color: 0x9cc7e6,
    key: "KeyF",
  },
] as const;

export type Part = (typeof PARTS)[number];
export type PartId = Part["id"];

/** パート 1 つの幅 (= レーンの幅) と、隣のパートとのすき間。全体は画面の中央に寄せる。 */
export const PART = { width: 200, gap: 90 } as const;

// ============================================================
// タイミング
// ============================================================

/** ノーツがレーンの上端に現れてから、叩く時刻にレセプターへ届くまでの時間。遊び心地はこの値で決まる。 */
export const APPROACH_MS = 1500;

/** プレイ中に流す曲の流し方。頭は演奏が始まる時刻にそろえる。曲と譜面は src/score/ に 1 曲ずつある。 */
export const MUSIC = {
  /** 音の大きさ。楽器の音が埋もれないよう、元の曲 (1) より小さくする。曲ごとの違いは、それぞれの gain でならす。 */
  volume: 0.32,
  /** 「おしまい!」が出るまでのこのミリ秒で、だんだん小さくして消す。 */
  fadeOutMs: 1500,
  /** 曲が譜面より遅れて聞こえるときに、早く流し始めるミリ秒。ブラウザが知らせる遅れは、これとは別に自動で打ち消す。 */
  advanceMs: 0,
  /** 流し始める時刻の何ミリ秒前から予約するか。 */
  scheduleAheadMs: 1000,
} as const;

/** 合図や知らせの効果音を、これより遅れたら鳴らさないミリ秒。 */
export const CUE_LATE_MS = 500;

// ============================================================
// 点数
// ============================================================

/**
 * 1 打の点数。Perfect は「base + コンボのボーナス」で、ほかの判定はその rate 倍。
 * コンボはパートごとに数え、Miss で途切れる。途切れたらボーナスも 0 に戻る。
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
  fontSize: 48,
  outlineWidth: 10,
} as const;

/**
 * 会場の応援でたまるゲージ。演奏中だけたまり、振るのをやめても減らない。満タンになると CHEER_POWER が出る。
 * たまる速さは、曲のテンポに合わせて振れている人の数に比例する。5 人なら 20 秒、10 人なら 10 秒で満タンになる。
 */
export const CHEER_GAUGE = {
  /** テンポに合わせて振れている人が 1 人のとき、空から満タンになるまでのミリ秒。 */
  fullMs: 100_000,
  /** 速くなるのはこの人数まで。これより増えても同じ速さでたまる。 */
  maxPeople: 10,
  /** 次の集計が届かないとき、同じようすが続いているとみなすミリ秒。集計の間隔 (CHEER.send.tallyMs) より長くする。 */
  holdMs: 3000,
} as const;

/** ゲージが満タンになると出る、おうえんパワー。出ているあいだは、チーム全体の点数の増え方が rate 倍になる。 */
export const CHEER_POWER = {
  durationMs: 10_000,
  rate: 2,
  /** 出ているあいだのゲージとチームの点数の色。 */
  color: 0xffd23f,
  /** 左の脇に出すことば。x と y は中心で、lines の y はそこから測る。ゆっくり上下に揺れる。上の NOW_PLAYING と下の JOIN_CODE のあいだに収める。 */
  word: {
    x: 260,
    y: 272,
    lines: [
      { text: "おうえん", y: -84, fontSize: 72, outlineWidth: 14, fill: 0xffd23f },
      { text: "パワー!", y: 0, fontSize: 72, outlineWidth: 14, fill: 0xffd23f },
      { text: "スコア 2ばい", y: 76, fontSize: 44, outlineWidth: 10 },
    ],
    bob: { height: 8, periodMs: 1600 },
    pop: { from: 0.4, popMs: 500 },
  },
  /** 背景にかける金色と、昇っていく星。riseMs は星が下から上まで昇るミリ秒。 */
  glow: {
    color: 0xffe08a,
    alpha: 0.4,
    fadeMs: 500,
    stars: {
      count: 24,
      radius: 22,
      color: 0xffd23f,
      riseMs: 4000,
      /** 星が昇る x の区間。ノーツと見間違えないよう、レーンを避ける。 */
      x: [
        [20, 395],
        [655, 685],
        [945, 975],
        [1235, 1265],
        [1525, 1900],
      ],
    },
  },
} as const;

/**
 * 遊んでいる曲の名前と作者。途中から見た人にも分かるよう、準備を待つあいだから演奏が終わるまで左上に出しておく。
 * QR (JOIN_CODE) と同じ列の上端に、同じ幅の紙色の札で書く。x は札の中心、y は札の上端。中の y は札の上端から文字の中心まで。
 * 名前が長くて maxWidth を超えたら、文字を縮めて収める。
 */
export const NOW_PLAYING = {
  x: 260,
  y: 24,
  panel: { width: 280, height: 96, radius: 24 },
  title: { prefix: "♪ ", y: 38, fontSize: 32, maxWidth: 248 },
  artist: { prefix: "音楽：", y: 74, fontSize: 22, maxWidth: 248 },
} as const;

/** 応援に参加するための QR。紙色の札に、ことばと一緒に書く。x は札の中心、y は札の上端。 */
export const JOIN_CODE = {
  x: 260,
  y: 424,
  panel: { width: 280, height: 330, radius: 28 },
  /** QR の一辺。読み取りに要るまわりの余白も含む。 */
  size: 272,
  /** y は札の上端から文字の中心まで。 */
  label: { text: "スマホで おうえん!", y: 36, fontSize: 28 },
  /**
   * 演奏の画面で、QR を出す・出さないを切り替えるキー。楽器のキー (PARTS) とぶつけない。
   * 切り替えると URL の ?qr= も書き換えるので、読み込み直しても曲を選び直しても保つ。
   */
  toggleKey: "KeyQ",
} as const;

/**
 * 参加用の QR を出す画面 (/join)。部屋を含まない QR を、大きく出したり印刷したりする。
 * printSize は印刷したときの QR の一辺。A4 の縦 1 枚に、ことばと URL と一緒に収まる大きさ。
 */
export const JOIN_PAGE = {
  title: JOIN_CODE.label.text,
  guide: "QR を よみとって「おとで さがす」を おしてね",
  /** 超音波モードが OFF だと、部屋を含まない QR からは部屋に入れない。 */
  ultrasonicOff: "いまは おとで さがせないよ。ゲームがめんの QR を よみとってね",
  printSize: "14cm",
} as const;

/** 会場の応援の表示。画面の右上に、上から人数・ゲージ・1 人 1 つの丸を出す。ゲージと丸のあいだには CHEER_RANKING が入る。x は中心。中の y はここの y から測る。 */
export const CHEER_METER = {
  x: 1660,
  y: 60,
  /** 人数の桁が増えて maxWidth を超えたら、文字を縮めて収める。 */
  label: { text: "おうえん", unit: "にん", fontSize: 44, outlineWidth: 10, maxWidth: 300 },
  /** y は棒の上端。 */
  gauge: { width: 280, height: 32, y: 38, color: 0xf2a39b },
  /**
   * 応援している人の丸。y・width・height は並べる枠で、収まらなくなったら丸を小さくする。
   * CHEER_RANKING が出ているあいだは、枠の上端を belowRanking にずらす。
   * pitch は隣の丸までの間隔、radius は半径、glow は光っている丸のまわりの明かり (半径の何倍か)。
   */
  lights: {
    y: 96,
    belowRanking: 404,
    width: 280,
    height: 320,
    pitch: 56,
    radius: 19,
    outline: 4,
    on: 0xffd23f,
    off: { color: 0x8c8078, alpha: 0.45 },
    glow: { scale: 1.45, alpha: 0.45 },
  },
} as const;

/**
 * 会場の応援のランキング。CHEER_METER のゲージと丸のあいだに、紙色の札で出す。
 * x は札の中心、y は札の上端。中の y は札の上端から測る。名前が長くて maxWidth を超えたら、文字を縮めて収める。
 */
export const CHEER_RANKING = {
  x: 1660,
  y: 160,
  panel: { width: 316, height: 290, radius: 24 },
  title: { text: "おうえん ランキング", y: 30, fontSize: 28 },
  /** 1 行目の中心の y と、行の間隔。 */
  rows: { y: 76, pitch: 46, fontSize: 28 },
  /** 順位の丸。1〜3 位は色を変える。 */
  badge: {
    x: -128,
    radius: 17,
    fontSize: 22,
    colors: [0xffd23f, 0xd9dde3, 0xe8a66b],
    other: 0xfbf3df,
  },
  name: { x: -102, maxWidth: 156 },
  /** 点数の右端。 */
  points: { x: 140, maxWidth: 76 },
  /** まだ誰もポイントがないときに出すことば。 */
  empty: { text: "ふって\nランクインしよう!", y: 160, fontSize: 30 },
} as const;

/** 曲のテンポに合わせて振れている人の数だけ、草原に現れるペンライト。色はパートの色を順に使う。 */
export const PENLIGHT = {
  /** 光る筒の太さと長さ、持ち手、筒のまわりの明かり。 */
  width: 24,
  length: 96,
  grip: { width: 18, length: 36 },
  glow: { size: 12, alpha: 0.4 },
  /** 持ち手の下端を置く範囲。x は、キャラに隠れないよう、両脇とキャラのすき間の区間。 */
  areas: {
    x: [
      [130, 400],
      [640, 700],
      [930, 990],
      [1220, 1280],
      [1520, 1790],
    ],
    y: [880, 1060],
  },
  /** 参加している人がこの数を超えたら小さくし始める。minScale より小さくはしない。 */
  fullSizeUntil: 40,
  minScale: 0.3,
  /** 出きる・消えきるまでのミリ秒。集計の間隔 (CHEER.send.tallyMs) より短くする。 */
  popMs: 350,
  /** 拍に合わせた揺れ。angle は片側の傾き (ラジアン)、stagger は人ごとのずれの幅 (拍)。 */
  swing: { angle: 0.42, stagger: 0.16 },
} as const;

// ============================================================
// レーン
// ============================================================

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

// ============================================================
// ノーツ
// ============================================================

/**
 * 判定ごとの幅。叩いた時刻とノーツの時刻のずれが、前後ともこのミリ秒以内ならその判定になる。
 * perfect は 60fps の 2 フレームぶん。
 */
export const JUDGE_WINDOW_MS = { perfect: 33, good: 120, miss: 200 } as const;

/** レーンを落ちてくるノーツ。 */
export const NOTE = { radius: 45 } as const;

// ============================================================
// 判定の演出
// ============================================================

/**
 * 判定が出たときに、レセプターのまわりへ出す演出。輪が広がり、つぶが散り、ことばが浮かぶ。
 * grades のキーは判定の名前 (Grade)。判定の種類を増やしたら、ここにも同じ名前で足す。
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

// ============================================================
// キャラ
// ============================================================

/** レーンの真下に立つキャラ。bottom は足元の高さ。 */
export const CHARACTER = {
  size: 200,
  bottom: 1004,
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

// ============================================================
// 案内の文字
// ============================================================

/**
 * 画面の中央に出す案内。紙色の札に、こげ茶の文字で書く。
 * x と y は札の中心。レーンに重なっても読めるよう、札で下を隠す。
 */
export const MESSAGE = {
  x: SCREEN.width / 2,
  y: 330,
  fontSize: 56,
  /** 札の、文字のまわりの余白と角の丸み。 */
  panel: { paddingX: 64, paddingY: 32, radius: 48 },
  /** 全パートの準備がそろうのを待っているあいだの案内。 */
  start: {
    text: "みんなで がっきを たたいて じゅんびしよう!",
    /** ゆっくり上下に揺れる。height は片側の振れ幅、periodMs は 1 往復のミリ秒。 */
    bob: { height: 10, periodMs: 1600 },
    /** 札の下に小さく書く、曲の名前と作者。gap は札の中心からの距離。 */
    credit: { gap: 110, fontSize: 32, outlineWidth: 8 },
    /** 始まってから消えきるまでのミリ秒。準備ができた印も同じ長さで消える。 */
    fadeMs: 400,
  },
} as const;

/**
 * 始まるのを待っているあいだ、叩かれて準備ができたパートのレセプターに出す印。
 * レセプターの内側の輪をパートの色で塗り、その上にことばを書く。
 */
/**
 * 全パートの準備がそろってから始まるまでの合図。words を stepMs ごとに 1 つずつ、画面の中央に出す。
 * 最後のことばを出した瞬間に演奏が始まり、ノーツが落ち始める。
 */
export const COUNTDOWN = {
  words: ["3", "2", "1", "スタート!"],
  stepMs: 800,
  /** 数字と最後のことばの文字の大きさ。 */
  fontSize: { count: 220, last: 150 },
  outlineWidth: 18,
  /** 出た瞬間は大きく、ratio が until に届いたところで縮みきる。ratio は 1 つのことばを出している時間に対する割合。 */
  pop: { from: 1.8, until: 0.35 },
  /** 1 つのことばを出している時間のうち、この割合を過ぎたら薄くなり始める。 */
  fadeFrom: 0.65,
} as const;

/** カウントダウンを始めてから演奏が始まるまでのミリ秒。最後のことば以外の数だけ待つ。 */
export const COUNTDOWN_MS = COUNTDOWN.stepMs * (COUNTDOWN.words.length - 1);

/**
 * 曲が終わったことを知らせることば。最後のノーツが叩けなくなってから delayMs 後に、画面の中央に出す。
 * 出してから holdMs 後に消え、代わりにリザルトを出す。
 */
export const FINISH = {
  word: "おしまい!",
  /** 最後のノーツが叩けなくなってから出すまでのミリ秒。最後の判定の演出と、曲が消えるのを待つ。 */
  delayMs: 1700,
  /** 出してからリザルトに替わるまでのミリ秒。 */
  holdMs: 2500,
  fontSize: 150,
  /** 出た瞬間のふくらみ。from の大きさから始め、popMs のミリ秒でふくらみきる。 */
  pop: { from: 1.8, popMs: 500 },
  /** 出たあと、ゆっくり上下に揺れる。height は片側の振れ幅、periodMs は 1 往復のミリ秒。 */
  bob: { height: 10, periodMs: 1600 },
} as const;

/**
 * リザルト。「おしまい!」のあとに、プレイ画面をまるごと覆って出す。出したままにする。
 * 上から、見出し・お祝いのことば・チームの点数の札・キャラと楽器ごとの札・応援のランキング・戻る案内を縦に積む。
 * 積んだ全体を area の上下のあいだの中央に置くので、ランキングや達成の印が出ると、そのぶん全体が上にずれる。
 * 大きさと間隔は、設計上の画面 (SCREEN) の px。色は絵本ふうの配色より少し明るい、リザルトだけのもの。
 */
export const RESULT = {
  /** 画面全体に敷く下地。画面の center を中心に、inner から outer へ楕円に広がる。 */
  backdrop: { inner: "#fff9e8", outer: "#e1f0dc", center: { x: 0.5, y: 0.35 } },
  /** 中身を置く範囲の上端と下端。 */
  area: { top: 53, bottom: 1048 },
  /** 文字の色。strong は点数などの数字。 */
  ink: 0x493029,
  strong: 0xbb6144,
  /** 見出し。y は、積んだ全体の上端から文字の中心まで (header の中はどれも同じ)。 */
  heading: { text: "♪ えんそう おつかれさま ♪", y: 18, fontSize: 24, color: 0xb66d52 },
  /**
   * お祝いのことば (controller/result-praise.ts)。達成したときと、よく叩けたときは、色を変えてゆっくり拡大縮小する。
   * scale まで halfMs かけて大きくなり、同じ時間で戻る。maxWidth を超えたら、文字を縮めて収める。
   */
  praise: {
    y: 80.6,
    fontSize: 52.8,
    maxWidth: 1700,
    celebrate: { color: 0xad603e, scale: 1.035, halfMs: 1400 },
  },
  /** チーム全体の点数の札。幅は中身に合わせる。textY は札の中心から文字の中心まで。gaps は数字の左と右のすき間。 */
  total: {
    y: 166.5,
    height: 69,
    radius: 32,
    paddingX: 22.4,
    color: 0xfff8df,
    shadow: { color: 0xd4bd8f, y: 3 },
    fontSize: 24,
    textY: 3.5,
    points: { y: -1.5, fontSize: 38.4, color: 0xc36841, gaps: [21, 14] },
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
      color: 0xffedb8,
      border: { color: 0xc98c4e, width: 2 },
      shadow: { color: 0xe2bd7d, y: 3 },
      ink: 0x96502e,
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
      inner: "#fff4c9",
      outer: "#f6de9d",
      /** 中心から inner の色のままの範囲と、outer の色になりきるところ。楕円の中心から角までの長さに対する割合。 */
      stops: [0.3, 0.72],
      border: { color: "#e8c17b", width: 3, dash: [7, 4] },
      pulse: { scale: 1.06, alpha: 0.7, halfMs: 2000 },
    },
    crown: {
      x: 100,
      y: 9.75,
      scale: 0.75,
      angle: -12,
      fill: 0xf8cf69,
      line: 0x66412f,
      jewel: 0xe98a70,
      shadow: { color: 0xfff7df, y: 2 },
    },
    sparkles: {
      fontSize: 25.6,
      twinkle: { rise: 5, scale: 1.18, alpha: 0.6, halfMs: 1300 },
      marks: [
        { text: "✦", x: 19, y: 50, color: 0xd99a42, delayMs: 0 },
        { text: "✦", x: 185, y: 84, color: 0xd99a42, delayMs: 500 },
        { text: "♪", x: 23, y: 150, color: 0xd47d64, delayMs: 250 },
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
      color: 0xfffaf0,
      shadow: { color: 0xdbcdb5, y: 4 },
      name: { y: 32, fontSize: 22.4, maxWidth: 233 },
      /** 点と、さいこうコンボの行。数字だけ大きく、色を変える。gap は数字の左右のすき間。 */
      row: { fontSize: 16, strongFontSize: 19.2, gap: 7 },
      points: { y: 67.5, unit: "てん" },
      combo: { y: 99.5, before: "さいこう", after: "コンボ" },
      /** 判定ごとの数。上に破線を引き、ことばの下に数を書く。xs は札の中心からの、perfect・good・miss の列の位置。 */
      judges: {
        line: { y: 123, width: 233, color: 0xdac9ab, dash: [3, 3] },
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
        color: 0xfae4a6,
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
    color: 0xfff7e4,
    rows: { y: 62, pitch: 24, fontSize: 16, nameMaxWidth: 150 },
  },
  /**
   * 曲を選ぶ画面へ戻る案内。リザルトが出てから waitMs が過ぎるまでは、叩いても戻らない。
   * 戻るのは、曲を選ぶ画面で「もどる」の楽器 (SONG_SELECT.cancel) を叩いたときか、Esc を押したとき。
   * text はその楽器の名前のうしろに続ける。marginTop は上に空けるすき間。
   */
  back: {
    waitMs: 2000,
    text: " または Esc で きょくを えらびなおす",
    marginTop: 16,
    height: 50,
    paddingX: 23,
    fontSize: 16,
    color: 0xfffaf0,
    border: { color: 0x80664e, width: 2 },
  },
} as const;

export const READY_MARK = {
  word: "OK!",
  fontSize: 40,
  /** 出た瞬間のふくらみ。from の大きさから始め、popMs のミリ秒でふくらみきる。 */
  pop: { from: 0.4, popMs: 300 },
} as const;

// ============================================================
// 応援 (スマホで開く /cheer)
// ============================================================

/** スマホをペンライトのように振る応援。 */
export const CHEER = {
  /** 振りの検出。速さは回転の速さで、単位は度/秒。 */
  swing: {
    /** これより遅い動きは振りとみなさない。小さくすると、軽く振っただけでも数える。 */
    minSpeed: 120,
    /** 山の高さのこの割合まで遅くなったら、折り返したとみなす。 */
    fall: 0.5,
    /** 折り返しの速さのこの倍まで速くなったら、次の振りとみなす。 */
    rise: 2,
    /**
     * 前の振りからこのミリ秒が過ぎるまでは、次の振りを数えない。
     * 大きくすると、小刻みに振ったときに間引かれて、テンポに合った振りに見えてしまう。
     */
    minIntervalMs: 80,
  },
  /** 曲のテンポに合っているかの判定。 */
  rhythm: {
    /** 合っているとみなす間隔。単位は拍。比べるのは、1 つ前か 2 つ前の振りとのあいだ。 */
    beats: [1, 2],
    /** 間隔のずれを許す割合。 */
    tolerance: 0.2,
    /** 直近のいくつの振りを見て、そのうちいくつが合っていればよいか。 */
    swings: 4,
    matches: 3,
    /** この拍数のあいだ振らなければ、やめたとみなして数え直す。 */
    restBeats: 4,
  },
  /**
   * 振ったときの光り方。振った瞬間に 1 の明るさになり、fadeMs かけて rest まで暗くなる。
   * 激しく振ったときに画面がちかちか点滅しないよう、ゆっくり暗くする。短くしないこと。
   */
  light: { rest: 0.35, fadeMs: 900 },
  /** 応援のやりとり。 */
  send: {
    /** スマホが、応援のようすが変わったかを見て送る間隔。 */
    everyMs: 1000,
    /** ようすが変わらなくても、振っているあいだはこの間隔で送り直す。 */
    repeatMs: 5000,
    /** 最後に届いてからこのミリ秒が過ぎた人は、振っていないとみなす。repeatMs の 2 倍より長くする。 */
    expireMs: 12_000,
    /** サーバーが集計をまとめてゲーム画面に送る間隔。 */
    tallyMs: 1000,
  },
  /**
   * ゲーム画面の進み具合を、スマホにそろえて見せるためのやりとり。
   * 時刻は「あと何ミリ秒か」で送る。通信にかかった時間は、サーバーとの往復から見積もって差し引く。
   */
  sync: {
    /** ゲージや点数が変わったときに、ゲーム画面が送り直す間隔。段階が変わったときはすぐ送る。 */
    stageEveryMs: 1000,
    /** サーバーとの往復の時間を測る間隔。 */
    pingEveryMs: 3000,
    /** 直近のいくつの往復を見るか。見積もりには、そのうちいちばん短いものを使う。電波の揺れで長くなった回を除くため。 */
    pingSamples: 5,
  },
  /** スマホに返す手ごたえ。振動はミリ秒で、配列なら「震える・止まる・震える…」の長さ。 */
  feedback: {
    vibrate: {
      /** 振ったとき。曲のテンポに合っているときは少し強くする。 */
      swing: 12,
      rhythm: 30,
      /** カウントダウンの 1 つずつと、演奏が始まった瞬間。 */
      count: 40,
      start: [80, 60, 160],
      /** おうえんパワーが出た瞬間と、曲が終わったとき。 */
      power: [100, 60, 100, 60, 300],
      finish: [200, 100, 200],
    },
    /** 振動の配列を iPhone で鳴らすときの、1 回ずつのすき間の最小。iPhone は 1 回ずつしか震えないので、配列は回数として使う。 */
    hapticGapMs: 100,
    /** スマホから鳴らす音の大きさ。会場の曲を邪魔しないよう、小さくする。 */
    volume: 0.25,
    /** 拍の目印が光ってから消えるまでの、1 拍に対する割合。 */
    pulse: 0.6,
  },
  /**
   * 1 人ずつの、おうえんポイント。演奏中に振るとたまる。曲が始まるたびに 0 に戻る。
   * 1 回振るごとに swing、曲のテンポに合っていれば rhythm。おうえんパワーが出ているあいだは CHEER_POWER.rate 倍。
   */
  points: {
    label: "おうえんポイント",
    unit: "pt",
    swing: 1,
    rhythm: 3,
    /** サーバーが受け付ける上限。これより大きい値は、壊れた値として捨てる。 */
    max: 999_999,
  },
  /** 参加するときに入れる名前。maxLength は文字数。入れずに参加した人は fallback で出す。 */
  name: { maxLength: 8, fallback: "ななし", storageKey: "cheer-name" },
  /** ランキングに出す人数。screen はゲーム画面、phone はスマホ。 */
  ranking: { screen: 5, phone: 3 },
  /**
   * つなぎ直した人が頼める席番号の上限 (これ未満)。これより大きい番号は、壊れた値として捨てて空いている席を渡す。
   * 誰でもつなげるので、大きな番号を頼まれて集計の文字列が長くなりすぎないようにする。
   */
  maxWantedSeat: 1000,
  /** サーバーが受け付ける 1 拍の長さ。これより外は、壊れた値として捨てる。 */
  beatRangeMs: { min: 200, max: 2000 },
  /** サーバーが受け付ける、超音波の 1 フレームの長さ。これより外は、壊れた値として捨てる。 */
  beaconPeriodMs: { min: 100, max: 10_000 },
  /** 始めてからこのミリ秒が過ぎてもセンサーの値が来なければ、タップで応援してもらう。 */
  sensorWaitMs: 1000,
} as const;

// ============================================================
// 曲を選ぶ画面 (/)
// ============================================================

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
  /** 選んでいる曲の札の色。 */
  selectedColor: 0xf5d07a,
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

// ============================================================
// 超音波 (ゲーム画面とスマホの音でのやりとり)
// ============================================================

/**
 * 超音波モード。ゲーム画面のスピーカーから人に聞こえにくい高い音を流し、スマホのマイクで聞き取る。
 * - 音で部屋に入る: 部屋の名前を音にして流し続け、`/cheer` で「おとで さがす」を押したスマホがその部屋に入る
 * - 音で遅れを測る: 流す音の区切りの時刻をスマホに伝え、実際に聞こえた時刻との差から、会場の音がスマホに届くまでの遅れを測る
 *
 * 実機で読めることを確かめたので、enabled を true にしていつも使う。false にすると、超音波を使う前と何も変わらない。
 * URL の ?ultrasonic=0 でその場だけ切り、?ultrasonic=1 で入れる (/ /play /cheer。QR と音で入るときは自動で引き継ぐ)。
 * QR は ON でも OFF でも出したままにする。
 *
 * 音の形: [チャープ (低い音から高い音へ滑らかに上がる音)][すき間][データの記号 × symbols] を 1 つのフレームとして繰り返す。
 * チャープはフレームの区切りを見つけるのと、届いた時刻を細かく測るのに使う。
 * データの記号は 16 本の高さのどれか 1 つを鳴らして 4 bit を表す (16 値の FSK)。
 */
export const ULTRASONIC = {
  /** 超音波モードを使うか。URL の ?ultrasonic= があれば、そちらを優先する。実機で読めることを確かめたので ON にした。 */
  enabled: true,
  /** 流す音の大きさ (0 から 1)。大きいほど遠くまで届くが、聞こえる人が増える。 */
  volume: 0.25,
  /** チャープ。fromHz から toHz まで lengthMs かけて上がる。 */
  chirp: { fromHz: 17_500, toHz: 19_500, lengthMs: 60 },
  /** チャープと最初の記号のあいだのすき間。チャープの響きが記号に重ならないようにする。 */
  gapMs: 20,
  /** データの記号。lowestHz から stepHz ずつ高くした 16 本の高さを使う。奇数番目の記号は stepHz の半分だけ上にずらす。 */
  tone: { lowestHz: 17_500, stepHz: 125, count: 16 },
  /** 1 記号の長さ。音の切れ目で「プチッ」と鳴らないよう、頭とおしりの rampMs で大きさを滑らかに変える。 */
  symbol: { lengthMs: 80, rampMs: 8 },
  /** データの記号の数。部屋の名前 32 bit + 誤り検出 (CRC-16) 16 bit を 4 bit ずつで 12 個。 */
  symbols: 12,
  /** ゲーム画面とスマホの音の出口の最後に入れるローパスフィルタ。超音波の帯域を空けておく。 */
  lowpass: { hz: 17_000, stages: 4 },
  /**
   * 譜面の隙間に送る。parts の楽器を叩く予定の時刻の beforeMs 前から afterMs 後までにかかる記号は、鳴らさずに休む。
   * 叩いた音や楽器の音にかき消されて読み違えるより、休んで「読めなかった」とわかるほうが、ほかのフレームで補いやすい。
   * 太鼓は低い音で、超音波の帯域にはほとんど音が出ないので避けない。
   * 休みが多いほど、演奏中に音で入れるまで長くなる。この値で 3 曲を見積もると、演奏中に入れるまで長くて 5 秒ほど
   * (前 60ms・後 150ms で全部の楽器を避けると、シャイニングスターで最大 16 秒ほど)。
   */
  avoidNotes: {
    beforeMs: 30,
    afterMs: 80,
    parts: ["handbell", "castanets", "triangle"] as readonly PartId[],
  },
  /** ゲーム画面が、流す音をどれだけ先まで予約しておくか。 */
  scheduleAheadMs: 1200,
  /** 聞く側の設定。 */
  listen: {
    /** マイクの音から、この高さより下を削ってから調べる。曲や声の大きな音に、チャープが埋もれないようにする。 */
    highpassHz: 16_000,
    /** チャープとの似ている度合い (0 から 1) がこれを超えたら、チャープが来たとみなす。 */
    chirpThreshold: 0.25,
    /** 記号の高さの強さが、2 番目の高さのこの倍に満たなければ、読めなかった記号とみなす。 */
    toneMargin: 2,
    /** 直近のいくつのフレームを重ねて読むか。休んだ記号やかき消された記号を、ほかのフレームで補う。 */
    frames: 8,
    /** 「おとで さがす」で、このミリ秒のあいだ読めなければ、QR を案内する。 */
    giveUpMs: 20_000,
  },
  /** 音で遅れを測る。 */
  delay: {
    /** 直近のいくつの測った値を見るか。真ん中の値 (中央値) を使う。 */
    samples: 7,
    /** 測れたとみなすのに要る数。 */
    minSamples: 3,
    /** 遅れとして受け付ける範囲。外れたものは、ほかの音を聞き違えたとみなして捨てる。 */
    rangeMs: { min: -50, max: 400 },
    /** ゲーム画面が、流す音の区切りの時刻を送り直す間隔。音の時計と画面の時計のずれを直すため。 */
    resendMs: 10_000,
  },
  /**
   * 遅れが測れたスマホで、拍の位置まで合わせて振れたら「ぴったり」としてポイントを足す。
   * 振りの検出は折り返しで反応するので、拍からの決まったずれ offsetMs を差し引く。実機で測って決める。
   */
  onBeat: { tolerance: 0.15, offsetMs: 0, bonus: 2, label: "ぴったり!" },
} as const;

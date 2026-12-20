import { COLORS } from "#/config/screen";

// 会場の応援のうち、ゲーム画面に出すもの。ゲージとおうえんパワー、参加用の QR、応援の丸とランキング、ペンライト。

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
  color: COLORS.gold,
  /** 左の脇に出すことば。x と y は中心で、lines の y はそこから測る。ゆっくり上下に揺れる。上の NOW_PLAYING と下の JOIN_CODE のあいだに収める。 */
  word: {
    x: 260,
    y: 272,
    lines: [
      { text: "おうえん", y: -84, fontSize: 72, outlineWidth: 14, fill: COLORS.gold },
      { text: "パワー!", y: 0, fontSize: 72, outlineWidth: 14, fill: COLORS.gold },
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
      color: COLORS.gold,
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
  /** ?qr= を書いていないときに出すか。設定 (QR を だす) で変えられ、端末に覚えておく。 */
  shownByDefault: true,
  storageKey: "qr-default",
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
  gauge: { width: 280, height: 32, y: 38, color: COLORS.accent },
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
    on: COLORS.accent,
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
    colors: [COLORS.gold, 0xd9dde3, 0xe8a66b],
    other: COLORS.paper,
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
  /** 線のゆらし方。画面の上でキャラ (scripts/make-character-frames.ts) と同じ見た目になる値。 */
  wobble: { seeds: [7, 23], scale: 5, frequency: 0.0276 },
} as const;

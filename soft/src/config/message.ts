import { SCREEN } from "#/config/screen";

// 案内の文字。ほかのすべての手前に重ねる。準備を待つあいだの札、遊んでいる曲、始まる合図、曲が終わった知らせ。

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

/**
 * 始まるのを待っているあいだ、叩かれて準備ができたパートのレセプターに出す印。
 * レセプターの内側の輪をパートの色で塗り、その上にことばを書く。
 */
export const READY_MARK = {
  word: "OK!",
  fontSize: 40,
  /** 出た瞬間のふくらみ。from の大きさから始め、popMs のミリ秒でふくらみきる。 */
  pop: { from: 0.4, popMs: 300 },
} as const;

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

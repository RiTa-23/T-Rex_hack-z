/** 絵のコマ。線が少しだけ違う 2 枚ずつで、scripts/make-character-frames.ts が書き出す。 */
const FRAMES = import.meta.glob<string>("/src/assets/characters/frames/*.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

function framesOf(pose: string) {
  const frame = (index: number) => FRAMES[`/src/assets/characters/frames/${pose}-${index}.svg`];
  return [frame(1), frame(2)] as const;
}

// パート。1 パートにキャラ 1 体とレーン 1 本。

/**
 * 左から順のパート。1 パートにキャラ 1 体とレーン 1 本。key は KeyboardEvent.code。
 * frames は入れ替えて出す 2 コマの絵。hitFrames は叩いたときの絵で、frames と同じ大きさ・同じ位置で描く。
 */
export const PARTS = [
  {
    id: "taiko",
    name: "太鼓",
    frames: framesOf("taiko"),
    hitFrames: framesOf("taiko-hit"),
    color: 0xf2a39b,
    key: "KeyA",
  },
  {
    id: "handbell",
    name: "ハンドベル",
    frames: framesOf("handbell"),
    hitFrames: framesOf("handbell-hit"),
    color: 0xf5d07a,
    key: "KeyS",
  },
  {
    id: "castanets",
    name: "カスタネット",
    frames: framesOf("castanets"),
    hitFrames: framesOf("castanets-hit"),
    color: 0xa9d6a0,
    key: "KeyD",
  },
  {
    id: "triangle",
    name: "トライアングル",
    frames: framesOf("triangle"),
    hitFrames: framesOf("triangle-hit"),
    color: 0x9cc7e6,
    key: "KeyF",
  },
] as const;

export type Part = (typeof PARTS)[number];
export type PartId = Part["id"];

/** パート 1 つの幅 (= レーンの幅) と、隣のパートとのすき間。全体は画面の中央に寄せる。 */
export const PART = { width: 200, gap: 90 } as const;

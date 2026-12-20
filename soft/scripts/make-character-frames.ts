// キャラの絵のコマ (src/assets/characters/frames/) を書き出す。パート 4 つ × 待ち・叩き × 2 コマの 16 枚。
// ロゴと同じく、線が少しだけ違う 2 枚を拍ごとに入れ替えて、手書きの絵のように見せる。
// 元の絵 (src/assets/characters/*.svg) か下の値を変えたら次を実行し、書き出された SVG も一緒にコミットする。
//
//   node scripts/make-character-frames.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** 書き出すパート。src/config/parts.ts の id と同じ。 */
const PARTS = ["taiko", "handbell", "castanets", "triangle"];

/** 線のゆらし方。seeds の数だけコマができる。 */
const WOBBLE = {
  /** コマごとのゆれ方の種。 */
  seeds: [7, 23],
  /** ゆれの大きさ。絵の viewBox (240) の単位。 */
  scale: 6,
  /** ゆれの細かさ。大きいほど細かく波打つ。 */
  frequency: 0.023,
};

const characters = join(dirname(fileURLToPath(import.meta.url)), "../src/assets/characters");
const frames = join(characters, "frames");
mkdirSync(frames, { recursive: true });

for (const part of PARTS) {
  for (const pose of [part, `${part}-hit`]) {
    const source = readFileSync(join(characters, `${pose}.svg`), "utf8").trim();
    for (const [index, seed] of WOBBLE.seeds.entries()) {
      writeFileSync(join(frames, `${pose}-${index + 1}.svg`), `${wobble(source, seed)}\n`);
    }
  }
}

// 絵の中身をまるごと、ゆれのフィルタでくるむ。種を決めてあるので、いつ書き出しても同じ絵になる。
function wobble(source: string, seed: number): string {
  const open = source.match(/<svg[^>]*>/)?.[0];
  if (!open || !source.endsWith("</svg>")) throw new Error("SVG の形が想定とちがう");
  const inner = source.slice(source.indexOf(open) + open.length, -"</svg>".length);
  const { scale, frequency } = WOBBLE;
  const filter =
    `<filter id="wobble" x="-10%" y="-10%" width="120%" height="120%" color-interpolation-filters="sRGB">` +
    `<feTurbulence type="fractalNoise" baseFrequency="${frequency}" numOctaves="2" seed="${seed}" result="noise"/>` +
    `<feDisplacementMap in="SourceGraphic" in2="noise" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/>` +
    `</filter>`;
  return `${open}${filter}<g filter="url(#wobble)">${inner}</g></svg>`;
}

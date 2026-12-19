import { PARTS } from "#/config";
import { STEPS_PER_BAR, toSteps, type Song } from "#/score/chart";

// 作った譜面を、src/score/ の曲のファイルと同じ形の TypeScript にする。
// 手で直して正式な曲に足すときの下書きになる。曲のファイルは src/assets/music/<id>.mp3 に置く前提で書く。

export function toSongSource(song: Song): string {
  const name = bindingName(song.id);
  const lines = [
    `import music from "#/assets/music/${song.id}.mp3";`,
    `import type { Section, Song } from "#/score/chart";`,
    ``,
    `// 「${oneLine(song.title)}」の譜面。曲の音から自動で作った下書き。BPM ${song.bpm}・4/4 拍子。書き方は src/score/chart.ts。`,
    ``,
    `const sections: Section[] = [`,
  ];
  for (const { name: sectionName, bars } of song.sections) {
    lines.push(`  {`, `    name: ${JSON.stringify(sectionName)},`, `    bars: {`);
    for (const { id } of PARTS) {
      const quoted = bars[id].map((bar) => JSON.stringify(spaced(bar)));
      lines.push(`      ${id}: [${quoted.join(", ")}],`);
    }
    lines.push(`    },`, `  },`);
  }
  lines.push(
    `];`,
    ``,
    `export const ${name}: Song = {`,
    `  id: ${JSON.stringify(song.id)},`,
    `  title: ${JSON.stringify(song.title)},`,
    `  artist: ${JSON.stringify(song.artist)},`,
    `  music,`,
    `  gain: ${song.gain},`,
    `  bpm: ${song.bpm},`,
    `  firstBarMs: ${song.firstBarMs},`,
    `  sections,`,
    `};`,
    ``,
  );
  return lines.join("\n");
}

/** 1 小節を、見やすいように半分で空白を入れて書く。"x...x..." → "x... x..."。 */
function spaced(bar: string): string {
  const steps = toSteps([bar]);
  return `${steps.slice(0, STEPS_PER_BAR / 2)} ${steps.slice(STEPS_PER_BAR / 2)}`;
}

/** コメントに入れる文字列。改行があるとコメントが途中で終わるので、空白にする。 */
function oneLine(text: string): string {
  return text.replace(/[\r\n\u2028\u2029]+/g, " ");
}

/** 書き出すファイルの中で、すでに使っている名前。 */
const TAKEN = new Set(["music", "sections", "Section", "Song"]);

/** JavaScript で変数の名前に使えない語。 */
const RESERVED = new Set(
  (
    "break case catch class const continue debugger default delete do else enum export extends " +
    "false finally for function if import in instanceof new null return super switch this throw " +
    "true try typeof var void while with implements interface let package private protected " +
    "public static yield await async arguments eval undefined"
  ).split(" "),
);

/**
 * id から、書き出す曲の変数の名前を作る。"my-song" → "mySong"。
 * 数字で始まる名前や、使えない名前・すでに使っている名前のときは、頭に song を付ける ("12345" → "song12345")。
 */
function bindingName(id: string): string {
  const words = id.split(/[^A-Za-z0-9]+/).filter(Boolean);
  const name = words
    .map((word, index) => (index === 0 ? word : word[0].toUpperCase() + word.slice(1)))
    .join("");
  if (!name) return "song";
  if (/^[0-9]/.test(name) || RESERVED.has(name) || TAKEN.has(name)) {
    return `song${name[0].toUpperCase()}${name.slice(1)}`;
  }
  return name;
}

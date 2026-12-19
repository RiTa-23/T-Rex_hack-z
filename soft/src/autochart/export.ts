import { PARTS } from "#/config";
import { STEPS_PER_BAR, toSteps, type Song } from "#/score/chart";

// 作った譜面を、src/score/ の曲のファイルと同じ形の TypeScript にする。
// 手で直して正式な曲に足すときの下書きになる。曲のファイルは src/assets/music/<id>.mp3 に置く前提で書く。

export function toSongSource(song: Song): string {
  const name = camelCase(song.id);
  const lines = [
    `import music from "#/assets/music/${song.id}.mp3";`,
    `import type { Section, Song } from "#/score/chart";`,
    ``,
    `// 「${song.title}」の譜面。曲の音から自動で作った下書き。BPM ${song.bpm}・4/4 拍子。書き方は src/score/chart.ts。`,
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

/** "my-song" → "mySong"。数字で始まるときは頭に song を付ける ("12345" → "song12345")。 */
function camelCase(id: string): string {
  const name = id.replace(/-([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());
  return /^[0-9]/.test(name) ? `song${name}` : name || "song";
}

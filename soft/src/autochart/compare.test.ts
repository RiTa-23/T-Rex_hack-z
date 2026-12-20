import { readFile } from "node:fs/promises";
import { MPEGDecoder } from "mpg123-decoder";
import { beforeAll, describe, expect, it } from "vite-plus/test";

import { analyzeAudio, toSong, type Analysis } from "#/autochart/build";
import { detectOnsets, type Audio } from "#/autochart/onset";
import { measureTone } from "#/autochart/tone";
import { PARTS } from "#/config";
import { beatMs, createScore, type Song, type Tone } from "#/score/chart";
import { SONGS } from "#/score/songs";

// 手で書いた譜面がある曲を自動で作らせ、手書きの譜面とどれくらい合うかを比べる。
//
// BPM と小節の頭は合っていてほしいので、合否を決める。
// 叩く位置は、手書きの譜面に編曲としての判断 (歌の邪魔をしないなど) が入っているので、
// 4 パートをまとめた「どこかを叩く位置」だけ下限を決め、パートごとの合い方は記録として出すだけにする。

/** 4 パートをまとめた叩く位置の F 値の下限。いまはどの曲も 0.7 以上。 */
const MIN_F_MEASURE = 0.65;

describe.each(SONGS)("$title を自動で作る", (song) => {
  let analysis: Analysis;
  let tone: Tone;
  beforeAll(async () => {
    const audio = await decodeMp3(new URL(`../assets/music/${song.id}.mp3`, import.meta.url));
    analysis = analyzeAudio(audio);
    // 調子は、手書きの譜面の小節に合わせて測る。
    const barCount = song.sections.reduce((sum, { bars }) => sum + bars.taiko.length, 0);
    tone = measureTone(audio, detectOnsets(audio), song.bpm, song.firstBarMs, barCount);
  }, 60_000);

  // 曲や譜面の小節を変えたら、ここで出る値を曲のファイルの tone に書き直す。
  it("曲に書いてある調子 (tone) が、音から測った値と同じ", () => {
    expect(song.tone).toEqual(tone);
  });

  it("BPM が手書きの譜面と合う (1% 以内。倍や半分にもならない)", () => {
    expect(Math.abs(analysis.bpm - song.bpm) / song.bpm).toBeLessThan(0.01);
  });

  it("小節の頭が手書きの譜面と合う (8 分音符の半分以内)", () => {
    // 手書きの譜面は頭に空の小節を置くことがあるので、小節の長さで割った余りで比べる。
    const barMs = beatMs(song) * 4;
    const offset = (((analysis.firstBarMs - song.firstBarMs) % barMs) + barMs) % barMs;
    expect(Math.min(offset, barMs - offset)).toBeLessThan(beatMs(song) / 4);
  });

  it(`叩く位置が手書きの譜面とおおよそ合う (F 値 ${MIN_F_MEASURE} 以上)`, () => {
    const auto = toSong(analysis, song);
    const report = compare(song, auto);
    console.info(`${song.title}: ${JSON.stringify(report)}`);
    expect(report.all.f).toBeGreaterThanOrEqual(MIN_F_MEASURE);
  });
});

type Match = { precision: number; recall: number; f: number };

// 手書きと自動の譜面で、叩く時刻がどれだけ重なるか。両方の譜面がある時刻の範囲だけで比べる。
function compare(hand: Song, auto: Song): { all: Match } & Record<string, Match> {
  const tolerance = beatMs(hand) / 2 / 2;
  const handEntries = createScore(hand).entries;
  const autoEntries = createScore(auto).entries;
  const end = Math.min(handEntries.at(-1)!.time, autoEntries.at(-1)!.time);
  const times = (entries: typeof handEntries) => [
    ...new Set(entries.filter(({ time }) => time <= end).map(({ time }) => Math.round(time))),
  ];
  const report: { all: Match } & Record<string, Match> = {
    all: match(times(handEntries), times(autoEntries), tolerance),
  };
  for (const { id } of PARTS) {
    const only = (entries: typeof handEntries) => entries.filter(({ value }) => value === id);
    report[id] = match(times(only(handEntries)), times(only(autoEntries)), tolerance);
  }
  return report;
}

// expected の時刻ごとに、tolerance 以内にある actual の時刻を 1 つずつ割り当てて数える。
function match(expected: number[], actual: number[], tolerance: number): Match {
  const used = new Set<number>();
  let hits = 0;
  for (const time of expected) {
    const found = actual.findIndex(
      (other, index) => !used.has(index) && Math.abs(other - time) <= tolerance,
    );
    if (found < 0) continue;
    used.add(found);
    hits++;
  }
  const precision = actual.length ? hits / actual.length : 0;
  const recall = expected.length ? hits / expected.length : 0;
  const f = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  const round = (value: number) => Math.round(value * 100) / 100;
  return { precision: round(precision), recall: round(recall), f: round(f) };
}

// ブラウザでは decodeAudioData を使う。Node にはないので、テストでは MP3 のデコーダで波形にする。
async function decodeMp3(url: URL): Promise<Audio> {
  const decoder = new MPEGDecoder();
  await decoder.ready;
  try {
    const { channelData, sampleRate } = decoder.decode(new Uint8Array(await readFile(url)));
    return { channels: channelData, sampleRate };
  } finally {
    decoder.free();
  }
}

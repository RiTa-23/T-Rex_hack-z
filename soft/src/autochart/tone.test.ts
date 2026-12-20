import { describe, expect, it } from "vite-plus/test";

import { detectOnsets, type Audio } from "#/autochart/onset";
import { measureTone } from "#/autochart/tone";

const SAMPLE_RATE = 22_050;

// bpm 120 は 1 小節 2 秒。小節ごとに大きさを変えた、hz ヘルツの音。
function tones(hz: number, volumes: number[]): Audio {
  const perBar = SAMPLE_RATE * 2;
  const samples = new Float32Array(volumes.length * perBar);
  for (let index = 0; index < samples.length; index++) {
    const volume = volumes[Math.floor(index / perBar)];
    samples[index] = volume * Math.sin((2 * Math.PI * hz * index) / SAMPLE_RATE);
  }
  return { channels: [samples], sampleRate: SAMPLE_RATE };
}

function toneOf(audio: Audio, barCount: number) {
  return measureTone(audio, detectOnsets(audio), 120, 0, barCount);
}

describe("曲の調子を測る", () => {
  it("小節ごとの音の大きさを、いちばん大きい小節を 9 として並べる", () => {
    expect(toneOf(tones(440, [0.1, 0.5, 0.9, 0.45]), 4).loudness).toBe("1595");
  });

  it("音のない曲は、どの小節も 0", () => {
    expect(toneOf(tones(440, [0, 0]), 2).loudness).toBe("00");
  });

  it("低い音の曲は low が、高い音の曲は high が大きい", () => {
    const bass = toneOf(tones(80, [0.5, 0.5]), 2);
    const treble = toneOf(tones(8_000, [0.5, 0.5]), 2);
    expect(bass.low).toBeGreaterThan(treble.low);
    expect(treble.high).toBeGreaterThan(bass.high);
  });
});

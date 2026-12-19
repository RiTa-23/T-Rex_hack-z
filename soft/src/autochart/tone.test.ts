import { describe, expect, it } from "vite-plus/test";

import type { Audio } from "#/autochart/onset";
import { measureTone } from "#/autochart/tone";

const SAMPLE_RATE = 22_050;

// bpm 120 は 8 分音符 1 つが 0.25 秒。8 分音符ごとに大きさを変えた音。
function tones(volumes: number[]): Audio {
  const perStep = SAMPLE_RATE / 4;
  const samples = new Float32Array(Math.round(volumes.length * perStep));
  for (let index = 0; index < samples.length; index++) {
    const volume = volumes[Math.floor(index / perStep)];
    samples[index] = volume * Math.sin((2 * Math.PI * 440 * index) / SAMPLE_RATE);
  }
  return { channels: [samples], sampleRate: SAMPLE_RATE };
}

describe("曲の調子を測る", () => {
  it("8 分音符ごとの音の大きさを、いちばん大きいところを z として並べる", () => {
    const wave = measureTone(tones([0.1, 0.5, 0.9, 0.3, 0, 0, 0.9, 0.9]), 120, 0, 1).wave;
    expect(wave).toBe("4jzc00zz");
  });

  it("音のない曲は、どこも 0", () => {
    expect(measureTone(tones(Array(16).fill(0)), 120, 0, 2).wave).toBe("0".repeat(16));
  });
});

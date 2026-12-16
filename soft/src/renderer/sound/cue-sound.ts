import * as Tone from "tone";
import type { Cue } from "#/controller/cue";

/** at は鳴り始めるまで、length は伸ばす長さ。どちらも秒。 */
type Note = { pitch: string; at: number; length: number };

const chord = (pitches: string[], at: number, length: number): Note[] =>
  pitches.map((pitch) => ({ pitch, at, length }));

// きっかけごとの節まわし。楽器の音とぶつからないよう、どれも曲と同じ変ニ長調の、主和音の音だけで作る。
const MELODIES: Record<Cue, Note[]> = {
  // 「ポン」。
  count: [{ pitch: "G#4", at: 0, length: 0.12 }],
  // 数字より高い和音で「ポーン!」。
  start: chord(["C#5", "F5", "G#5", "C#6"], 0, 0.45),
  // 「ジャ・ジャ・ジャーン!」。ことばがふくらみきるころに伸ばす和音へ届く。
  finish: [
    ...chord(["F4", "G#4"], 0, 0.1),
    ...chord(["G#4", "C#5"], 0.15, 0.1),
    ...chord(["C#4", "G#4", "C#5", "F5"], 0.3, 0.9),
  ],
  // 札がふくらむのに合わせて「タラララン」と駆け上がり、点数をたたえる和音で終わる。
  result: [
    ...["C#5", "F5", "G#5", "C#6"].map((pitch, index) => ({
      pitch,
      at: index * 0.09,
      length: 0.1,
    })),
    ...chord(["C#5", "G#5", "F6"], 0.45, 1.1),
  ],
};

// 合図や知らせの効果音。楽器と同じく、Tone.js のシンセで作る仮の音。
export function createCueSound(output: Tone.ToneAudioNode) {
  // 木琴のような、立ち上がりが速くて丸い音。
  const synth = new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: "triangle" },
    envelope: { attack: 0.005, decay: 0.3, sustain: 0.25, release: 0.5 },
    volume: -8,
  }).connect(output);

  return {
    /** time は AudioContext の時刻 (秒)。 */
    play: (cue: Cue, time: number) => {
      for (const { pitch, at, length } of MELODIES[cue]) {
        synth.triggerAttackRelease(pitch, length, time + at);
      }
    },
    destroy: () => synth.dispose(),
  };
}

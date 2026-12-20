import { nextStartTime } from "#/renderer/sound/start-time";
import { onVolumeChange, volumeGain } from "#/settings/volume";
import type { SelectInput } from "#/song-select/song-select";

/** 画面を操作したときの効果音。 */
export type Se = "select" | "decide" | "cancel";

/** 選ぶ画面への入力で鳴らす音。 */
export function soundOf(input: SelectInput): Se {
  return input === "prev" || input === "next" ? "select" : input;
}

type Voice = "wood" | "bell";

/** at は鳴り始めるまで、length は伸ばす長さ。どちらも秒。velocity は強さ (0〜1)。 */
type Note = { voice: Voice; pitch: string; at: number; length: number; velocity: number };

// 絵本をめくるような、やわらかい音にする。楽器の音とぶつからないよう、曲と同じ変ニ長調の主和音の音だけで作る。
const MELODIES: Record<Se, Note[]> = {
  // 木をそっと叩く「コトッ」。何度も鳴るので小さく短く。
  select: [{ voice: "wood", pitch: "F5", at: 0, length: 0.08, velocity: 0.55 }],
  // オルゴールが上がって「ポロン♪」。
  decide: [
    { voice: "bell", pitch: "G#5", at: 0, length: 0.2, velocity: 0.6 },
    { voice: "bell", pitch: "C#6", at: 0.1, length: 0.5, velocity: 0.75 },
  ],
  // 下がって「ポトン」。
  cancel: [
    { voice: "wood", pitch: "G#5", at: 0, length: 0.1, velocity: 0.95 },
    { voice: "wood", pitch: "F5", at: 0.11, length: 0.18, velocity: 0.85 },
  ],
};

type Kit = { play: (sound: Se) => void };

function createKit(Tone: typeof import("tone")): Kit {
  const master = new Tone.Gain(volumeGain("se")).toDestination();
  // 設定でつまみを動かしたら、その場で大きさを変える。
  onVolumeChange(() => master.gain.setValueAtTime(volumeGain("se"), Tone.immediate()));
  const output = new Tone.Volume(-10).connect(master);
  const voices: Record<Voice, import("tone").PolySynth> = {
    // 叩いた瞬間だけ倍音が乗り、すぐ丸い音になる。木琴やカリンバのような音。
    wood: new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 4,
      modulationIndex: 2.5,
      oscillator: { type: "sine" },
      modulation: { type: "sine" },
      envelope: { attack: 0.002, decay: 0.22, sustain: 0, release: 0.2 },
      modulationEnvelope: { attack: 0.002, decay: 0.05, sustain: 0, release: 0.05 },
    }).connect(output),
    // 少しきらっとして、長めに響く。オルゴールのような音。
    bell: new Tone.PolySynth(Tone.FMSynth, {
      harmonicity: 5,
      modulationIndex: 1.6,
      oscillator: { type: "sine" },
      modulation: { type: "sine" },
      envelope: { attack: 0.002, decay: 0.9, sustain: 0, release: 0.9 },
      modulationEnvelope: { attack: 0.002, decay: 0.25, sustain: 0, release: 0.25 },
    }).connect(output),
  };
  let lastStartTime: number | undefined;

  return {
    play: (sound) => {
      // ブラウザは操作の中でしか音を出せる状態にできないので、ここで起こす。
      if (Tone.getContext().state !== "running") void Tone.start();
      const time = nextStartTime(Tone.immediate(), lastStartTime);
      lastStartTime = time;
      for (const { voice, pitch, at, length, velocity } of MELODIES[sound]) {
        voices[voice].triggerAttackRelease(pitch, length, time + at, velocity);
      }
    },
  };
}

let kit: Promise<Kit> | undefined;

// 画面を移っても鳴り終わるよう、1 度作ったら使い回す。Tone.js はブラウザ専用なので、SSR で読まれないよう鳴らすときに読み込む。
export function playSe(sound: Se): void {
  kit ??= import("tone").then(createKit);
  void kit.then(({ play }) => play(sound));
}

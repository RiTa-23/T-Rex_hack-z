import * as Tone from "tone";
import { ULTRASONIC, type PartId } from "#/config";
import type { Cue } from "#/controller/cue";
import { createCueSound } from "#/renderer/sound/cue-sound";
import { nextStartTime } from "#/renderer/sound/start-time";
import { onVolumeChange, volumeGain } from "#/settings/volume";

type Instrument = {
  /** time は AudioContext の時刻 (秒)。 */
  play: (time: number) => void;
  destroy: () => void;
};

// 楽器ごとの音。音源ファイルがまだないので、Tone.js のシンセで作る仮の音。
// lowpass なら、超音波の帯域を空けておくため、高い音を削ってから鳴らす (超音波モード)。
export function createSound({ lowpass = false } = {}) {
  const filter = lowpass
    ? new Tone.Filter({
        type: "lowpass",
        frequency: ULTRASONIC.lowpass.hz,
        // 曲と同じく、12dB/オクターブを stages 段つないだ傾きにする。
        rolloff: (-12 * ULTRASONIC.lowpass.stages) as Tone.FilterRollOff,
      }).toDestination()
    : undefined;
  const master = new Tone.Gain(volumeGain("se"));
  if (filter) master.connect(filter);
  else master.toDestination();
  const output = new Tone.Volume(-6).connect(master);
  // 設定でつまみを動かしたら、その場で大きさを変える。叩いたときに変えると、Tone.js は少し先の時刻に予約するので、
  // 最初の 1 打が前の大きさで鳴ってしまう。
  const stopListening = onVolumeChange(() => {
    master.gain.setValueAtTime(volumeGain("se"), Tone.immediate());
  });
  const instruments: Record<PartId, Instrument> = {
    taiko: createTaiko(output),
    handbell: createHandbell(output),
    castanets: createCastanets(output),
    triangle: createTriangle(output),
  };
  const cueSound = createCueSound(output);
  // 楽器ごとに、最後に鳴らした時刻。
  const lastStartTimes: Partial<Record<PartId, number>> = {};

  return {
    play: (part: PartId) => {
      // ブラウザは操作の中でしか音を出せる状態にできないので、ここで起こす。
      if (Tone.getContext().state !== "running") void Tone.start();
      // Tone.js は既定で 0.1 秒先に予約する。それを待たずに鳴らす。
      // 同じ楽器を同じ時刻に 2 回鳴らすと例外になるので、前の音より後ろの時刻にする。
      const time = nextStartTime(Tone.immediate(), lastStartTimes[part]);
      lastStartTimes[part] = time;
      instruments[part].play(time);
    },
    playCue: (cue: Cue) => {
      // 音を出せる状態にするのは打鍵のほう。まだなら、あとからまとめて鳴らないように何もしない。
      if (Tone.getContext().state !== "running") return;
      cueSound.play(cue, Tone.immediate());
    },
    destroy: () => {
      for (const instrument of Object.values(instruments)) instrument.destroy();
      cueSound.destroy();
      stopListening();
      output.dispose();
      master.dispose();
      filter?.dispose();
    },
  };
}

// 高いところから一気に下がる低い音で「ドン」。
function createTaiko(output: Tone.ToneAudioNode): Instrument {
  const synth = new Tone.MembraneSynth({
    pitchDecay: 0.06,
    octaves: 5,
    envelope: { attack: 0.001, decay: 0.35, sustain: 0, release: 0.2 },
  }).connect(output);

  return {
    play: (time) => synth.triggerAttackRelease("C2", 0.3, time),
    destroy: () => synth.dispose(),
  };
}

// 倍音がきれいに並ばない FM の音を、長く響かせる。高さは曲 (変ニ長調) の和音になじむ音にする。
function createHandbell(output: Tone.ToneAudioNode): Instrument {
  const synth = new Tone.FMSynth({
    harmonicity: 3.01,
    modulationIndex: 12,
    envelope: { attack: 0.001, decay: 1.2, sustain: 0, release: 1.2 },
    modulationEnvelope: { attack: 0.001, decay: 0.4, sustain: 0, release: 0.4 },
    volume: -8,
  }).connect(output);

  return {
    play: (time) => synth.triggerAttackRelease("G#5", 0.8, time),
    destroy: () => synth.dispose(),
  };
}

// 短いノイズの高いところだけを通して「カッ」。
function createCastanets(output: Tone.ToneAudioNode): Instrument {
  const filter = new Tone.Filter({ type: "bandpass", frequency: 2600, Q: 1.5 }).connect(output);
  const synth = new Tone.NoiseSynth({
    noise: { type: "white" },
    envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 },
    volume: 4,
  }).connect(filter);

  return {
    play: (time) => synth.triggerAttackRelease(0.05, time),
    destroy: () => {
      synth.dispose();
      filter.dispose();
    },
  };
}

// 高い金属の音を細く長く。
function createTriangle(output: Tone.ToneAudioNode): Instrument {
  const synth = new Tone.FMSynth({
    harmonicity: 5.07,
    modulationIndex: 4,
    envelope: { attack: 0.001, decay: 1.6, sustain: 0, release: 1.6 },
    modulationEnvelope: { attack: 0.001, decay: 0.8, sustain: 0, release: 0.8 },
    volume: -14,
  }).connect(output);

  return {
    play: (time) => synth.triggerAttackRelease("G#6", 1.2, time),
    destroy: () => synth.dispose(),
  };
}

import * as Tone from "tone";
import type { CharacterId } from "#/assets/characters";

const UNLOCK_EVENTS = ["keydown", "pointerdown"] as const;

export type Sound = {
  /** その楽器の音をすぐに 1 回鳴らす。 */
  play: (part: CharacterId) => void;
  destroy: () => void;
};

// 楽器ごとの音。音源ファイルがまだないので、Tone.js のシンセで作る仮の音。
// 音を差し替えるときは、このファイルの中だけを直せば済むようにする。
export function createSound(): Sound {
  const output = new Tone.Volume(-6).toDestination();

  // 太鼓。高いところから一気に下がる低い音で「ドン」。
  const taiko = new Tone.MembraneSynth({
    pitchDecay: 0.06,
    octaves: 5,
    envelope: { attack: 0.001, decay: 0.35, sustain: 0, release: 0.2 },
  }).connect(output);

  // ハンドベル。倍音がきれいに並ばない FM の音を、長く響かせる。
  const handbell = new Tone.FMSynth({
    harmonicity: 3.01,
    modulationIndex: 12,
    envelope: { attack: 0.001, decay: 1.2, sustain: 0, release: 1.2 },
    modulationEnvelope: { attack: 0.001, decay: 0.4, sustain: 0, release: 0.4 },
    volume: -8,
  }).connect(output);

  // カスタネット。短いノイズの高いところだけを通して「カッ」。
  const castanetsFilter = new Tone.Filter({ type: "bandpass", frequency: 2600, Q: 1.5 }).connect(
    output,
  );
  const castanets = new Tone.NoiseSynth({
    noise: { type: "white" },
    envelope: { attack: 0.001, decay: 0.05, sustain: 0, release: 0.02 },
    volume: 4,
  }).connect(castanetsFilter);

  // トライアングル。高い金属の音を細く長く。
  const triangle = new Tone.FMSynth({
    harmonicity: 5.07,
    modulationIndex: 4,
    envelope: { attack: 0.001, decay: 1.6, sustain: 0, release: 1.6 },
    modulationEnvelope: { attack: 0.001, decay: 0.8, sustain: 0, release: 0.8 },
    volume: -14,
  }).connect(output);

  const players: Record<CharacterId, (time: number) => void> = {
    taiko: (time) => taiko.triggerAttackRelease("C2", 0.3, time),
    handbell: (time) => handbell.triggerAttackRelease("E5", 0.8, time),
    castanets: (time) => castanets.triggerAttackRelease(0.05, time),
    triangle: (time) => triangle.triggerAttackRelease("A6", 1.2, time),
  };

  // ブラウザは操作があるまで音を出せない。play は操作の外 (毎フレームの処理) から呼ばれるので、
  // 操作そのものをここで聞いて、最初の 1 回で音を出せる状態にする。
  const unlock = () => {
    if (Tone.getContext().state !== "running") void Tone.start();
  };
  for (const type of UNLOCK_EVENTS) window.addEventListener(type, unlock);

  return {
    play: (part) => {
      // 既定の先読み (0.1 秒) を待たず、叩いた瞬間に鳴らす。
      players[part](Tone.immediate());
    },
    destroy: () => {
      for (const type of UNLOCK_EVENTS) window.removeEventListener(type, unlock);
      for (const node of [taiko, handbell, castanets, castanetsFilter, triangle, output]) {
        node.dispose();
      }
    },
  };
}

import * as Tone from "tone";
import type { VolumeChannel } from "#/config";
import { setSpeakerTap } from "#/settings/speaker";

// サウンドテストのメーター。スピーカーに出る直前の音の大きさを、系統ごとに測る。
// ブラウザの中で測るので、スピーカーから実際に出た音や、スマホに届くかまでは測れない。

/** メーターの下の端 (dBFS)。これより小さい音は、鳴っていないとみなす。 */
export const FLOOR_DB = -72;

const FFT_SIZE = 2048;

export type LevelMeter = {
  /** いまの大きさ (実効値の dBFS)。鳴っていなければ FLOOR_DB。 */
  read: (channel: VolumeChannel) => number;
  destroy: () => void;
};

export function createLevelMeter(): LevelMeter {
  // 曲と超音波は、スピーカーにつなぐところ (toSpeaker) で測る。音を出す AudioContext ごとに 1 つ。
  const analysers = new Map<BaseAudioContext, { channel: VolumeChannel; node: AnalyserNode }>();
  setSpeakerTap((channel, source) => {
    let entry = analysers.get(source.context);
    if (!entry) {
      entry = { channel, node: new AnalyserNode(source.context, { fftSize: FFT_SIZE }) };
      analysers.set(source.context, entry);
    }
    source.connect(entry.node);
  });
  // 効果音は Tone.js の出口で測る。Tone.js を使うのは効果音だけ。
  const effects = new Tone.Analyser("waveform", FFT_SIZE);
  Tone.getDestination().connect(effects);
  const wave = new Float32Array(FFT_SIZE);

  return {
    read: (channel) => {
      if (channel === "se") return toDb(rms(effects.getValue() as Float32Array));
      let loudest = FLOOR_DB;
      for (const [context, entry] of analysers) {
        if (context.state === "closed") analysers.delete(context);
        else if (entry.channel === channel) {
          entry.node.getFloatTimeDomainData(wave);
          loudest = Math.max(loudest, toDb(rms(wave)));
        }
      }
      return loudest;
    },
    destroy: () => {
      setSpeakerTap(undefined);
      effects.dispose();
    },
  };
}

/** 波の大きさ (0 から 1) を dBFS にする。 */
export function toDb(amplitude: number): number {
  return amplitude > 0 ? Math.max(FLOOR_DB, 20 * Math.log10(amplitude)) : FLOOR_DB;
}

export function decibels(db: number): string {
  return db <= FLOOR_DB ? "無音" : `${db.toFixed(1)} dB`;
}

function rms(wave: Float32Array): number {
  let sum = 0;
  for (const value of wave) sum += value * value;
  return Math.sqrt(sum / wave.length);
}

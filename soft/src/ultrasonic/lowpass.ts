import { ULTRASONIC } from "#/config";

// 音の出口の最後に入れるローパスフィルタ (Web Audio)。曲や効果音が、超音波の帯域に入り込まないようにする。
// 12dB/オクターブのフィルタを ULTRASONIC.lowpass.stages 段つなぐ。

export type Lowpass = { input: AudioNode; output: AudioNode };

export function createLowpass(context: BaseAudioContext): Lowpass {
  const filters = Array.from(
    { length: ULTRASONIC.lowpass.stages },
    () => new BiquadFilterNode(context, { type: "lowpass", frequency: ULTRASONIC.lowpass.hz }),
  );
  filters.slice(1).forEach((filter, index) => filters[index].connect(filter));
  return { input: filters[0], output: filters.at(-1)! };
}

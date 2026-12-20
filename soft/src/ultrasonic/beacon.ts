import type { CheerBeacon } from "#/cheer/protocol";
import type { Clock } from "#/clock/clock";
import { ULTRASONIC } from "#/config";
import { toSpeaker } from "#/settings/speaker";
import { onVolumeChange, volumeGain } from "#/settings/volume";
import { encodeRoom } from "#/ultrasonic/code";
import { frameLayout, renderFrame } from "#/ultrasonic/signal";

export type Beacon = {
  /** 音を出せる状態にする。ブラウザは操作のあとでしか音を出せないので、叩いたときなどに呼ぶ。 */
  wake: () => void;
  /** 流している音の区切り。スマホが遅れを測るのに使う。まだ流していなければ undefined。 */
  info: () => CheerBeacon | undefined;
  destroy: () => void;
};

/**
 * busy(from, to) は、ゲームの時計で from から to までに、叩く予定があるか。
 * そのあいだにかかる記号は鳴らさずに休む (譜面の隙間に送る)。
 */
export type BeaconOptions = { clock: Clock; busy: (from: number, to: number) => boolean };

// ゲーム画面のスピーカーから、部屋の名前を超音波で流し続ける。演奏中も止めない。
// 送れない形の部屋の名前 (手で決めた ?room=test など) なら undefined。そのときは QR で入ってもらう。
export function createBeacon(room: string, { clock, busy }: BeaconOptions): Beacon | undefined {
  const symbols = encodeRoom(room);
  if (!symbols) {
    console.warn(`部屋の名前「${room}」は超音波で送れない形です。QR で入ってください。`);
    return undefined;
  }
  const context = new AudioContext();
  const volume = new GainNode(context, { gain: ULTRASONIC.volume * volumeGain("ultrasonic") });
  toSpeaker("ultrasonic", volume);
  // 設定でつまみを動かしたら、流している音の大きさもその場で変える。
  const stopListening = onVolumeChange(() => {
    volume.gain.value = ULTRASONIC.volume * volumeGain("ultrasonic");
  });
  const layout = frameLayout(context.sampleRate);
  const period = layout.frame / context.sampleRate;
  // 次のフレームを鳴らす、音の時計の時刻 (秒)。まだ決めていなければ undefined。
  let nextFrameAt: number | undefined;

  // 音の時計の時刻 time に鳴らした音が、スピーカーから出る時刻 (performance.now の時計)。
  const heardAt = (time: number): number => {
    const stamp = context.getOutputTimestamp?.();
    if (stamp?.contextTime !== undefined && stamp.performanceTime) {
      return stamp.performanceTime + (time - stamp.contextTime) * 1000;
    }
    return performance.now() + (time - context.currentTime) * 1000 + latencyMs(context);
  };
  // performance.now の時刻を、ゲームの時計の時刻にする。
  const toClock = (at: number) => at - performance.now() + clock.elapsed();

  const schedule = (start: number) => {
    const frameStart = toClock(heardAt(start));
    const { beforeMs, afterMs } = ULTRASONIC.avoidNotes;
    const rests = (k: number) => {
      const from = frameStart + (layout.symbolAt(k) * 1000) / context.sampleRate;
      const to = from + (layout.symbol * 1000) / context.sampleRate;
      return busy(from - afterMs, to + beforeMs);
    };
    const wave = renderFrame(symbols, context.sampleRate, rests);
    const buffer = new AudioBuffer({ length: wave.length, sampleRate: context.sampleRate });
    buffer.copyToChannel(wave, 0);
    const source = new AudioBufferSourceNode(context, { buffer });
    source.connect(volume);
    source.start(start);
  };

  const timer = setInterval(() => {
    if (context.state !== "running") return;
    const now = context.currentTime;
    nextFrameAt ??= now + 0.1;
    // タブが裏に回っていたなどで遅れたら、フレームの区切りの間隔を保ったまま先へ飛ばす。
    // 間隔を保てば、スマホに送った区切りの時刻がそのまま使える。
    while (nextFrameAt < now + 0.02) nextFrameAt += period;
    while (nextFrameAt < now + ULTRASONIC.scheduleAheadMs / 1000) {
      schedule(nextFrameAt);
      nextFrameAt += period;
    }
  }, 100);

  const wake = () => {
    if (context.state !== "running") void context.resume().catch(() => {});
  };
  wake();

  return {
    wake,
    info: () => {
      if (nextFrameAt === undefined || context.state !== "running") return undefined;
      return { nextInMs: heardAt(nextFrameAt) - performance.now(), periodMs: period * 1000 };
    },
    destroy: () => {
      clearInterval(timer);
      stopListening();
      void context.close();
    },
  };
}

// 鳴らした音が実際に聞こえるまでのミリ秒。対応していないブラウザでは 0 とみなす。
function latencyMs(context: AudioContext): number {
  const { baseLatency, outputLatency } = context as {
    baseLatency?: number;
    outputLatency?: number;
  };
  return ((baseLatency ?? 0) + (outputLatency ?? 0)) * 1000;
}

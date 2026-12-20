import { MUSIC } from "#/config";
import { createLowpass } from "#/ultrasonic/lowpass";
import type { Phase } from "#/controller/phase";
import { planMusic } from "#/renderer/sound/music-plan";
import type { Song } from "#/score/chart";
import { toSpeaker } from "#/settings/speaker";
import { volumeGain } from "#/settings/volume";
import type { IReadonlyTimeline } from "#/timeline/timeline";

export type Music = {
  /** 毎フレーム呼ぶ。曲を流す時刻が近づいたら予約する。予約するのは 1 回だけ。 */
  update: (phases: IReadonlyTimeline<Phase>, now: number) => void;
  destroy: () => void;
};

// プレイ中に流す曲。読み込み終わってから返すので、始めたときに遅れて鳴ることはない。
// 楽器の音と違って Tone.js は使わない。音が実際に聞こえるまでの遅れ (outputLatency) を知る手段がないため。
// lowpass なら、超音波の帯域を空けておくため、高い音を削ってから流す (超音波モード)。
export async function createMusic(song: Song, { lowpass = false } = {}): Promise<Music> {
  const context = new AudioContext();
  try {
    const level = MUSIC.volume * song.gain * volumeGain("bgm");
    const volume = new GainNode(context, { gain: level });
    if (lowpass) {
      const filter = createLowpass(context);
      volume.connect(filter.input);
      toSpeaker("bgm", filter.output);
    } else {
      toSpeaker("bgm", volume);
    }
    const buffer = await load(context, song.music);
    let scheduled = false;

    return {
      update: (phases, now) => {
        if (scheduled || !buffer || phases.entries.length === 0) return;
        // ブラウザは操作のあとでしか音を出せない。準備の打鍵が済んでいるので、ここで起こせる。
        // 起きるまでは時計が止まっていて、予約しても時刻がずれる。
        if (context.state !== "running") {
          void context.resume();
          return;
        }

        const plan = planMusic(phases, now, latencyMs(context));
        if (!plan) return;
        scheduled = true;

        const startAt = context.currentTime + plan.delayMs / 1000;
        const fadeAt = startAt + plan.lengthMs / 1000;
        const endAt = fadeAt + MUSIC.fadeOutMs / 1000;
        volume.gain.setValueAtTime(level, fadeAt);
        volume.gain.linearRampToValueAtTime(0, endAt);

        const source = new AudioBufferSourceNode(context, { buffer });
        source.connect(volume);
        source.start(startAt, plan.offsetMs / 1000);
        source.stop(endAt);
      },
      destroy: () => void context.close(),
    };
  } catch (error) {
    await context.close().catch(() => {});
    throw error;
  }
}

async function load(context: AudioContext, url: string): Promise<AudioBuffer | undefined> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return await context.decodeAudioData(await response.arrayBuffer());
  } catch (error) {
    // 読み込めなくても遊べるよう、曲なしで続ける。
    console.warn("曲を読み込めませんでした。曲なしで遊びます。", error);
    return undefined;
  }
}

// 鳴らした音が実際に聞こえるまでのミリ秒。無線のイヤホンやスピーカーでは 100 を超えることがある。
// 対応していないブラウザでは outputLatency がないので、0 とみなす。
function latencyMs(context: AudioContext): number {
  const { baseLatency, outputLatency } = context as {
    baseLatency?: number;
    outputLatency?: number;
  };
  return ((baseLatency ?? 0) + (outputLatency ?? 0)) * 1000;
}

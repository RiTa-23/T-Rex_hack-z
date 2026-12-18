import { CHEER } from "#/config";

/** スマホから返す音のきっかけ。 */
export type CheerSoundCue = "swing" | "rhythm" | "count" | "start" | "power" | "finish";

export type CheerSound = {
  play: (cue: CheerSoundCue) => void;
  setMuted: (muted: boolean) => void;
  close: () => void;
};

/** at は鳴り始めるまで、length は伸ばす長さ。どちらも秒。note は MIDI の音の番号。 */
type Note = { note: number; at: number; length: number };

const chord = (notes: number[], at: number, length: number): Note[] =>
  notes.map((note) => ({ note, at, length }));
const run = (notes: number[], step: number, length: number): Note[] =>
  notes.map((note, index) => ({ note, at: index * step, length }));

// 曲と同じ変ニ長調の、主和音の音だけで作る。会場の曲とぶつからないようにするため。
const [Cs4, F4, Gs4, Cs5, F5, Gs5, Cs6, F6] = [61, 65, 68, 73, 77, 80, 85, 89];

const MELODIES: Record<Exclude<CheerSoundCue, "swing">, Note[]> = {
  // テンポに合って振れたときの「チリン」。
  rhythm: [{ note: Cs6, at: 0, length: 0.12 }],
  // ゲーム画面のカウントダウンと同じ「ポン」と、始まりの「ポーン!」。
  count: [{ note: Gs4, at: 0, length: 0.12 }],
  start: chord([Cs5, F5, Gs5, Cs6], 0, 0.45),
  // おうえんパワーが出たときの「タラララン!」。
  power: [...run([Cs5, F5, Gs5, Cs6], 0.07, 0.1), ...chord([F5, Gs5, Cs6, F6], 0.3, 0.8)],
  // 曲が終わったときの「ジャ・ジャ・ジャーン!」。
  finish: [
    ...chord([F4, Gs4], 0, 0.1),
    ...chord([Gs4, Cs5], 0.15, 0.1),
    ...chord([Cs4, Gs4, Cs5, F5], 0.3, 0.9),
  ],
};

// スマホから鳴らす手ごたえの音。曲は会場のゲーム画面が流すので、こちらは短い効果音だけ。
// ブラウザは、画面に触れた処理の中で作った AudioContext でないと音を出さないので、ボタンを押したときに作る。
// iPhone は、消音モードのあいだは鳴らない。
export function createCheerSound(): CheerSound {
  const context = new AudioContext();
  void context.resume();
  const master = context.createGain();
  master.gain.value = CHEER.feedback.volume;
  master.connect(context.destination);
  const noise = createNoise(context);

  // 木琴のような、立ち上がりが速くて丸い音。
  const tone = ({ note, at, length }: Note) => {
    const start = context.currentTime + at;
    const oscillator = new OscillatorNode(context, {
      type: "triangle",
      frequency: 440 * 2 ** ((note - 69) / 12),
    });
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.5, start + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, start + length + 0.3);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + length + 0.35);
  };

  // ペンライトを振ったときの「シャッ」。高い音だけ残した雑音を、短く鳴らす。
  const shake = () => {
    const start = context.currentTime;
    const source = new AudioBufferSourceNode(context, { buffer: noise });
    const filter = new BiquadFilterNode(context, { type: "highpass", frequency: 5000 });
    const gain = new GainNode(context);
    gain.gain.setValueAtTime(0.35, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.08);
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
    source.stop(start + 0.1);
  };

  return {
    play: (cue) => {
      // タブが裏に回ってから戻ったときなどに、止められていることがある。
      if (context.state === "suspended") void context.resume();
      if (cue === "swing" || cue === "rhythm") shake();
      if (cue !== "swing") MELODIES[cue].forEach(tone);
    },
    setMuted: (muted) => {
      master.gain.value = muted ? 0 : CHEER.feedback.volume;
    },
    close: () => void context.close(),
  };
}

function createNoise(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * 0.1), context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < data.length; index++) data[index] = Math.random() * 2 - 1;
  return buffer;
}

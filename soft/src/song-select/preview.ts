import { SONG_PREVIEW } from "#/config";
import { toSpeaker } from "#/settings/speaker";
import { onVolumeChange, volumeGain } from "#/settings/volume";
import { cutExcerpt, findHighlight } from "#/song-select/highlight";

// 曲を選ぶ画面で、選んでいる曲の聞きどころを流す。ブラウザ専用なので、画面から import() で読み込む。
// 遊ぶときの曲 (renderer/sound/music.ts) と同じく、Tone.js を通さず Web Audio で流す。
// 超音波は流さない画面なので、ローパスは入れない。

export type PreviewTarget = {
  /** 曲の id。切り出した波形を覚えておく鍵にする。 */
  id: string;
  /** 曲のファイルの中身を読む。 */
  load: () => Promise<ArrayBuffer>;
  /** 曲ごとの大きさの違いをならす倍率。 */
  gain: number;
  bpm: number;
  firstBarMs: number;
};

export type Preview = {
  /** この曲に切り替える。undefined なら止める。 */
  play: (target: PreviewTarget | undefined) => void;
  destroy: () => void;
};

/** 切り出した聞きどころ。startMs は曲の頭からのミリ秒。 */
type Excerpt = { buffer: AudioBuffer; startMs: number };

/** 解析に使う周波数。読み込んだ曲をこの周波数にそろえる。 */
const DECODE_RATE = 44_100;

export function createPreview(): Preview {
  const excerpts = new Map<string, Promise<Excerpt | undefined>>();
  let context: AudioContext | undefined;
  /** 流している曲。 */
  let playing:
    | { id: string; gain: number; source: AudioBufferSourceNode; volume: GainNode }
    | undefined;
  /** 流したい曲。読み込み中や、音を出せるようになるのを待っているあいだも持っておく。 */
  let wanted: PreviewTarget | undefined;
  let destroyed = false;

  // ブラウザは操作のあとでしか音を出せない。まだ操作がなければ、最初の操作 (キーを押す・クリック) で流し始める。
  // 楽器はキーボードとしてつながっているので、楽器を叩けば流れる。
  const onGesture = () => {
    if (!canPlay()) return;
    removeGestureListeners();
    // 押したキーで札が動くことがある。画面がその入力を受けて流す曲を決め直してから始める。
    setTimeout(() => void start(), 0);
  };
  const gestures = ["keydown", "pointerdown"] as const;
  for (const type of gestures) window.addEventListener(type, onGesture, true);
  const removeGestureListeners = () => {
    for (const type of gestures) window.removeEventListener(type, onGesture, true);
  };

  // 設定でつまみを動かしたら、流している曲の大きさもその場で変える。
  const stopListening = onVolumeChange(() => {
    if (playing)
      playing.volume.gain.value = SONG_PREVIEW.volume * playing.gain * volumeGain("preview");
  });

  const stopPlaying = () => {
    if (!playing || !context) return;
    const { source, volume } = playing;
    playing = undefined;
    const now = context.currentTime;
    volume.gain.cancelScheduledValues(now);
    volume.gain.setValueAtTime(volume.gain.value, now);
    volume.gain.linearRampToValueAtTime(0, now + SONG_PREVIEW.stopMs / 1000);
    source.stop(now + SONG_PREVIEW.stopMs / 1000);
    source.addEventListener("ended", () => volume.disconnect());
  };

  const start = async () => {
    const target = wanted;
    if (!target || destroyed || playing?.id === target.id) return;
    // 音を出せるようになる前でも、読み込みと聞きどころ探しは先に済ませておく。
    const excerpt = await excerptOf(target);
    // 読み込んでいるあいだに別の曲に動いていたら、何もしない (動いた先の曲は、その曲の start が流す)。
    const stale = () => destroyed || wanted !== target || playing?.id === target.id;
    if (!excerpt || stale() || !canPlay()) return;
    context ??= new AudioContext();
    if (context.state !== "running") await context.resume();
    if (stale()) return;
    stopPlaying();

    const volume = new GainNode(context, {
      gain: SONG_PREVIEW.volume * target.gain * volumeGain("preview"),
    });
    toSpeaker("preview", volume);
    // 切り出した波形には入りと終わりのフェードが入っているので、そのまま繰り返せばよい。
    const source = new AudioBufferSourceNode(context, { buffer: excerpt.buffer, loop: true });
    source.connect(volume);
    source.start();
    playing = { id: target.id, gain: target.gain, source, volume };
  };

  const excerptOf = (target: PreviewTarget): Promise<Excerpt | undefined> => {
    const cached = excerpts.get(target.id);
    if (cached) {
      // 使った曲を後ろに回し、古いものから忘れる。
      excerpts.delete(target.id);
      excerpts.set(target.id, cached);
      return cached;
    }
    const excerpt = makeExcerpt(target);
    excerpts.set(target.id, excerpt);
    while (excerpts.size > SONG_PREVIEW.cacheSize) {
      excerpts.delete(excerpts.keys().next().value!);
    }
    // 読めなかった曲は、次に選んだときにもう一度試す。
    void excerpt.then((value) => {
      if (!value && excerpts.get(target.id) === excerpt) excerpts.delete(target.id);
    });
    return excerpt;
  };

  return {
    play: (target) => {
      wanted = target;
      if (playing && playing.id !== target?.id) stopPlaying();
      void start();
    },
    destroy: () => {
      destroyed = true;
      wanted = undefined;
      removeGestureListeners();
      stopListening();
      stopPlaying();
      const closing = context;
      // 消し終わってから閉じる。
      if (closing) setTimeout(() => void closing.close(), SONG_PREVIEW.stopMs + 50);
    },
  };
}

// 曲を読んで聞きどころを探し、その長さだけ切り出す。曲まるごとはメモリを食うので持たない。
async function makeExcerpt(target: PreviewTarget): Promise<Excerpt | undefined> {
  try {
    // 解析に使うだけなので、音を出さない OfflineAudioContext で読む。音を出せるようになる前でも読める。
    const decoder = new OfflineAudioContext(1, 1, DECODE_RATE);
    const decoded = await decoder.decodeAudioData(await target.load());
    const audio = {
      channels: Array.from({ length: decoded.numberOfChannels }, (_, at) =>
        decoded.getChannelData(at),
      ),
      sampleRate: decoded.sampleRate,
    };
    const startMs = findHighlight(audio, { bpm: target.bpm, firstBarMs: target.firstBarMs });
    const channels = cutExcerpt(audio, startMs, SONG_PREVIEW.lengthMs, SONG_PREVIEW.fadeMs);
    if (channels[0].length === 0) return undefined;
    const buffer = new AudioBuffer({
      numberOfChannels: channels.length,
      length: channels[0].length,
      sampleRate: decoded.sampleRate,
    });
    for (const [at, channel] of channels.entries()) buffer.copyToChannel(channel, at);
    return { buffer, startMs };
  } catch (error) {
    // 聞けなくても選べるので、曲を流さずに続ける。
    console.warn("曲の聞きどころを読み込めませんでした。", error);
    return undefined;
  }
}

/** 音を出せるか。操作のあとか、ブラウザが自動再生を許しているとき。 */
function canPlay(): boolean {
  const activation = (navigator as { userActivation?: { hasBeenActive: boolean } }).userActivation;
  // userActivation がないブラウザでは、試してみる (止められても resume が待つだけ)。
  return activation?.hasBeenActive ?? true;
}

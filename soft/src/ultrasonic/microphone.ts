import { createReceiver, type Receiver } from "#/ultrasonic/receiver";

export type MicrophoneListener = {
  /** チャープが聞こえたとき。heardAt はスマホの時計 (performance.now) の時刻。 */
  onChirp?: (heardAt: number) => void;
  /** 部屋の名前が読めたとき。 */
  onRoom?: (room: string) => void;
  /** 12 個の記号のうち、いくつを読めたか。増えたときに呼ぶ。 */
  onProgress?: (heard: number, total: number) => void;
};

/**
 * 先に済ませておくマイクの準備 (音の処理の用意と AudioWorklet の読み込み)。
 * 「おとで さがす」を押す前に済ませておき、押してから聞き始めるまでを短くする。
 * マイクそのものは押すまで使わない (使っている印が出てしまうため)。
 */
export type MicrophoneWarmup = {
  context: AudioContext;
  module: Promise<void>;
  dispose: () => void;
};

export type Microphone = {
  /** マイクを使えるようになったら true、許可されなかったなどで使えなければ false。 */
  ready: Promise<boolean>;
  /** 聞こえたことを知らせる先を替える。 */
  listen: (listener: MicrophoneListener) => void;
  close: () => void;
};

// マイクの音を少しずつ取り出して、メインのスレッドに送る AudioWorklet。
// ビルドの設定を増やさないよう、別のファイルにせず文字列から読み込む。
const TAP = `
class UltrasonicTap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(1024);
    this.filled = 0;
    this.start = 0;
  }
  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    if (this.filled === 0) this.start = currentFrame;
    this.buffer.set(channel, this.filled);
    this.filled += channel.length;
    if (this.filled + channel.length > this.buffer.length) {
      this.port.postMessage({ start: this.start, samples: this.buffer.slice(0, this.filled) });
      this.filled = 0;
    }
    return true;
  }
}
registerProcessor("ultrasonic-tap", UltrasonicTap);
`;

// これより長く途切れたら、つなぎ合わせずに聞き直す。
const MAX_GAP_SECONDS = 1;
// 音の時計と performance.now の対応を、直近のいくつの届き方から決めるか。
const CLOCK_SAMPLES = 50;

/** マイクの準備を先に済ませる。ボタンを押す前に呼んでよい (音の処理は止まったまま用意される)。 */
export function warmUpMicrophone(): MicrophoneWarmup {
  const context = new AudioContext();
  const module = loadTap(context);
  // 読み込みに失敗しても、押したときにもう一度読み込む。ここでは知らせない。
  module.catch(() => {});
  return { context, module, dispose: () => void context.close().catch(() => {}) };
}

// 読み込めないときは、その場で投げずに失敗した Promise を返す (AudioWorklet のない古いブラウザなど)。
// そうすれば、先に作った AudioContext を閉じる道筋がいつも残る。
function loadTap(context: AudioContext): Promise<void> {
  const url = URL.createObjectURL(new Blob([TAP], { type: "text/javascript" }));
  try {
    return context.audioWorklet.addModule(url).finally(() => URL.revokeObjectURL(url));
  } catch (error) {
    URL.revokeObjectURL(url);
    return Promise.reject(error);
  }
}

// スマホのマイクで超音波を聞く。ボタンを押した処理の中で呼ぶ (iPhone は、そうしないと音の処理を始められない)。
// HTTPS か localhost でしか使えない。warmup があれば、先に済ませた準備を使う (使い終わったら閉じる)。
export function createMicrophone(
  initial: MicrophoneListener = {},
  warmup?: MicrophoneWarmup,
): Microphone {
  let listener = initial;
  const context = warmup?.context ?? new AudioContext();
  void context.resume().catch(() => {});
  let stream: MediaStream | undefined;
  let closed = false;
  const { sampleRate } = context;
  // 作るのは、マイクを使えるようになってから。作れなかったら、ほかの失敗と同じく「使えない」にする。
  let receiver: Receiver | undefined;

  const ready = (async () => {
    try {
      receiver = createReceiver(sampleRate, forward());
      // AudioWorklet の読み込みと、マイクの許可を待つのを同時に進める。
      // 先に読み込んであれば、それを使う。失敗していたら読み込み直す。
      const module = (warmup?.module ?? Promise.reject(new Error("先に読み込んでいない"))).catch(
        () => loadTap(context),
      );
      // 高い音が消されないよう、エコー除去・雑音除去・音量の自動調整を切る。
      // 許可が下りたらすぐ覚えておく。読み込みが先に失敗していても、止められるようにするため。
      const permission = navigator.mediaDevices
        .getUserMedia({
          audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        })
        .then((granted) => {
          if (closed) for (const track of granted.getTracks()) track.stop();
          else stream = granted;
          return granted;
        });
      const [granted] = await Promise.all([permission, module]);
      if (closed) throw new Error("閉じたあとに許可された");
      const source = new MediaStreamAudioSourceNode(context, { mediaStream: granted });
      const tap = new AudioWorkletNode(context, "ultrasonic-tap");
      // 音の出口までつながないと、処理されないブラウザがある。音は出さない。
      const silent = new GainNode(context, { gain: 0 });
      source.connect(tap).connect(silent).connect(context.destination);
      tap.port.onmessage = ({ data }: MessageEvent<{ start: number; samples: Float32Array }>) =>
        receive(data.start, data.samples);
      await context.resume();
      return true;
    } catch (error) {
      console.warn("マイクを使えませんでした。", error);
      stop();
      return false;
    }
  })();

  // 受け取り始めた最初のサンプルの、音の時計での番号。と、それから何サンプル渡したか。
  let first: number | undefined;
  let pushed = 0;
  // 音の時計の時刻 (ミリ秒) を performance.now にするときに足す値の候補。
  let offsets: number[] = [];

  function forward() {
    return {
      onChirp: (index: number) => {
        if (first === undefined || offsets.length === 0) return;
        listener.onChirp?.(((first + index) / sampleRate) * 1000 + Math.min(...offsets));
      },
      onRoom: (room: string) => listener.onRoom?.(room),
      onProgress: (heard: number, total: number) => listener.onProgress?.(heard, total),
    };
  }

  function receive(start: number, samples: Float32Array) {
    if (!receiver) return;
    // 届いた瞬間は、そのまとまりの最後のサンプルより必ず後ろ。いちばん早く届いた回が、本来の対応にいちばん近い。
    // マイクに入ってから処理されるまでの遅れは測れないので、そのぶんは音で測る遅れに入る。
    const endMs = ((start + samples.length) / sampleRate) * 1000;
    offsets = [...offsets, performance.now() - endMs].slice(-CLOCK_SAMPLES);
    if (first === undefined) first = start;
    const gap = start - (first + pushed);
    if (gap < 0 || gap > MAX_GAP_SECONDS * sampleRate) {
      // 時計が戻ったか、長く途切れた。つなぎ合わせずに聞き直す。
      receiver = createReceiver(sampleRate, forward());
      first = start;
      pushed = 0;
    } else if (gap > 0) {
      // 少しだけ途切れたら、無音でつなぐ。チャープの時刻がずれないように。
      receiver.push(new Float32Array(gap));
      pushed += gap;
    }
    receiver.push(samples);
    pushed += samples.length;
  }

  function stop() {
    closed = true;
    for (const track of stream?.getTracks() ?? []) track.stop();
    void context.close().catch(() => {});
  }

  return {
    ready,
    listen: (next) => {
      listener = next;
    },
    close: stop,
  };
}

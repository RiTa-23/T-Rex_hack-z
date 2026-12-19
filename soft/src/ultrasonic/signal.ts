import { ULTRASONIC } from "#/config";

// 流す音の形。ゲーム画面 (つくる側) とスマホ (聞く側) が同じものを使う。
// 長さはサンプル数で表す。ゲーム画面とスマホで 1 秒あたりのサンプル数 (sampleRate) が違ってもよいよう、毎回 sampleRate から求める。

/** sampleRate のときの、1 フレームの中の位置。どれもフレームの頭からのサンプル数。 */
export type FrameLayout = {
  sampleRate: number;
  chirp: number;
  /** k 番目の記号が始まる位置。 */
  symbolAt: (k: number) => number;
  symbol: number;
  ramp: number;
  /** 1 フレームの長さ。 */
  frame: number;
};

export function frameLayout(sampleRate: number): FrameLayout {
  const samples = (ms: number) => Math.round((ms * sampleRate) / 1000);
  const chirp = samples(ULTRASONIC.chirp.lengthMs);
  const first = chirp + samples(ULTRASONIC.gapMs);
  const symbol = samples(ULTRASONIC.symbol.lengthMs);
  return {
    sampleRate,
    chirp,
    symbolAt: (k) => first + k * symbol,
    symbol,
    ramp: samples(ULTRASONIC.symbol.rampMs),
    frame: first + ULTRASONIC.symbols * symbol,
  };
}

/** 1 フレームの長さ (ミリ秒)。sampleRate によらない。 */
export const FRAME_MS =
  ULTRASONIC.chirp.lengthMs + ULTRASONIC.gapMs + ULTRASONIC.symbols * ULTRASONIC.symbol.lengthMs;

/** k 番目の高さ (Hz)。 */
export function toneHz(k: number, position = 0): number {
  const { lowestHz, stepHz } = ULTRASONIC.tone;
  // 奇数番目の記号は音の並びを半分ずらす。前の記号の残響が、次の記号の候補の音に重ならないようにする。
  return lowestHz + (k + (position % 2) / 2) * stepHz;
}

/** チャープの波形。聞く側は、これと似ている場所を探す。 */
export function chirpWave(sampleRate: number): Float32Array<ArrayBuffer> {
  const { fromHz, toHz, lengthMs } = ULTRASONIC.chirp;
  const length = Math.round((lengthMs * sampleRate) / 1000);
  const seconds = length / sampleRate;
  const ramp = Math.round((ULTRASONIC.symbol.rampMs * sampleRate) / 1000);
  const wave = new Float32Array(length);
  for (let n = 0; n < length; n++) {
    const t = n / sampleRate;
    const phase = 2 * Math.PI * (fromHz * t + ((toHz - fromHz) * t * t) / (2 * seconds));
    wave[n] = Math.sin(phase) * envelope(n, length, ramp);
  }
  return wave;
}

/**
 * 1 フレームの波形を作る。symbols は送る記号 (0 から 15)。
 * rests(k) が true の記号は鳴らさずに休む (譜面で叩く予定のところ)。チャープはいつも鳴らす。
 */
export function renderFrame(
  symbols: readonly number[],
  sampleRate: number,
  rests: (k: number) => boolean = () => false,
): Float32Array<ArrayBuffer> {
  const layout = frameLayout(sampleRate);
  const frame = new Float32Array(layout.frame);
  frame.set(chirpWave(sampleRate), 0);
  symbols.forEach((symbol, k) => {
    if (rests(k)) return;
    const start = layout.symbolAt(k);
    const step = (2 * Math.PI * toneHz(symbol, k)) / sampleRate;
    for (let n = 0; n < layout.symbol; n++) {
      frame[start + n] = Math.sin(step * n) * envelope(n, layout.symbol, layout.ramp);
    }
  });
  return frame;
}

// 頭とおしりの ramp サンプルで、大きさを 0 から滑らかに上げ下げする。急に鳴り始めると「プチッ」と聞こえる音が出る。
function envelope(n: number, length: number, ramp: number): number {
  const edge = Math.min(n, length - 1 - n);
  if (edge >= ramp) return 1;
  return 0.5 - 0.5 * Math.cos((Math.PI * edge) / ramp);
}

/** samples の start から length サンプルのうち、hz の高さの強さ (Goertzel 法)。 */
export function toneEnergy(
  samples: ArrayLike<number>,
  start: number,
  length: number,
  hz: number,
  sampleRate: number,
): number {
  const coefficient = 2 * Math.cos((2 * Math.PI * hz) / sampleRate);
  let previous = 0;
  let before = 0;
  for (let n = start; n < start + length; n++) {
    const current = samples[n] + coefficient * previous - before;
    before = previous;
    previous = current;
  }
  return previous * previous + before * before - coefficient * previous * before;
}

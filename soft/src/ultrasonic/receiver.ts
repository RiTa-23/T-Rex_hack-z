import { ULTRASONIC } from "#/config";
import { decodeRoom } from "#/ultrasonic/code";
import { createFft } from "#/ultrasonic/fft";
import { createHighpass } from "#/ultrasonic/highpass";
import { chirpWave, frameLayout, toneEnergy, toneHz } from "#/ultrasonic/signal";

export type ReceiverListener = {
  /** チャープが聞こえたとき。index は、聞き始めてから何サンプル目でチャープが始まったか。 */
  onChirp?: (index: number) => void;
  /** 部屋の名前が読めたとき。読めるたびに呼ぶ。 */
  onRoom?: (room: string) => void;
  /** 12 個の記号のうち、いくつを一度でも読めたか。増えたときに呼ぶ。待っているあいだの手ごたえに使う。 */
  onProgress?: (heard: number, total: number) => void;
};

export type Receiver = {
  /** マイクの音を、届いた順に続けて渡す。 */
  push: (samples: Float32Array) => void;
};

// 1 つの記号の読み取り。16 本の高さの強さを、合計が 1 になるように割ったもの。読めなかった記号は null。
type SymbolReading = Float64Array | null;

// 1 つのフレームの読み取り。start はフレームの頭 (チャープの始まり) のサンプルの番号。
// 記号は届いたものから順に読む。read[k] は、k 番目の記号をもう調べたか (読めなかったものも含む)。
type FrameReading = { start: number; symbols: SymbolReading[]; read: boolean[] };

// 畳み込みに使う FFT の長さの最小。チャープより十分長くする (下の fftSizeFor)。
const MIN_FFT_SIZE = 1 << 13;

// マイクの音を聞き、チャープを探して、そのうしろの記号から部屋の名前を読む。
//
// 1. 低い音を削る (曲や声の大きな音に、チャープの似ている度合いが埋もれないように)
// 2. チャープの波形と畳み込み、似ている度合い (正規化した相互相関、0 から 1) が高い場所を探す
// 3. 見つかったら、その場所を基準に 12 個の記号の位置で 16 本の高さの強さを測る
// 4. 直近のフレームの読み取りを足し合わせて読む。休んだ記号やかき消された記号を、ほかのフレームで補う
//
// すぐ読めるように、2 つの工夫をする。
// - 同じフレームが繰り返し流れているので、聞き始めて最初のチャープより前に聞いた音も、1 つ前のフレームの後半として読む。
//   チャープを待ってからフレームを聞き直さなくてよいので、どこから聞き始めても、ほぼ 1 フレームの長さで読める
// - フレームの終わりを待たず、記号が届くたびに読み、12 個がそろった時点で読む
export function createReceiver(sampleRate: number, listener: ReceiverListener): Receiver {
  const layout = frameLayout(sampleRate);
  const highpass = createHighpass(ULTRASONIC.listen.highpassHz, sampleRate);
  const template = chirpWave(sampleRate);
  // サンプリング周波数が高いマイクほどチャープのサンプル数が増えるので、長さはそこから決める。
  const FFT_SIZE = fftSizeFor(template.length);
  const fft = createFft(FFT_SIZE);
  // 調べるために覚えておく音の長さ。1 フレーム + 畳み込み 1 回ぶんより長くする。
  const HISTORY = powerOfTwoAtLeast(layout.frame + 2 * FFT_SIZE);
  const templateNorm = Math.sqrt(template.reduce((sum, value) => sum + value * value, 0));
  // チャープの波形を FFT しておく。畳み込むたびに使う。
  const templateRe = new Float64Array(FFT_SIZE);
  const templateIm = new Float64Array(FFT_SIZE);
  templateRe.set(template);
  fft.transform(templateRe, templateIm);

  const history = new Float32Array(HISTORY);
  let received = 0;
  // まだ畳み込んでいない最初のサンプル。
  let correlated = 0;
  // チャープの候補。いちばん似ていた場所と、その度合い。
  let candidate: { index: number; score: number } | undefined;
  // 直近のフレームの読み取り。
  let frames: FrameReading[] = [];
  // 最後に見つけたチャープの位置。
  let lastChirp: number | undefined;
  let heard = 0;
  const window = layout.symbol - 2 * layout.ramp;

  const at = (index: number) => history[index % HISTORY];
  const copy = (start: number, length: number) => {
    const out = new Float32Array(length);
    for (let n = 0; n < length; n++) out[n] = at(start + n);
    return out;
  };

  // 届いている音で、畳み込めるところまで畳み込む。
  const correlate = () => {
    const valid = FFT_SIZE - template.length + 1;
    while (received - correlated >= FFT_SIZE) {
      const block = copy(correlated, FFT_SIZE);
      const re = Float64Array.from(block);
      const im = new Float64Array(FFT_SIZE);
      fft.transform(re, im);
      // 相互相関は、片方の共役を掛けて逆変換したもの。
      for (let k = 0; k < FFT_SIZE; k++) {
        const r = re[k] * templateRe[k] + im[k] * templateIm[k];
        const i = im[k] * templateRe[k] - re[k] * templateIm[k];
        re[k] = r;
        im[k] = i;
      }
      fft.transform(re, im, true);
      // 正規化のために、チャープの長さぶんの音の大きさを順にずらしながら求める。
      let energy = 0;
      for (let m = 0; m < template.length; m++) energy += block[m] * block[m];
      for (let lag = 0; lag < valid; lag++) {
        const score = energy > 0 ? re[lag] / (templateNorm * Math.sqrt(energy)) : 0;
        peak(correlated + lag, score);
        const leaving = block[lag];
        const entering = block[lag + template.length] ?? 0;
        energy = Math.max(0, energy - leaving * leaving + entering * entering);
      }
      correlated += valid;
    }
  };

  // 似ている度合いが閾値を超えたら候補にし、チャープの長さぶん先まで高いものが来なければ決める。
  const peak = (index: number, score: number) => {
    if (candidate && index - candidate.index > template.length) {
      found(candidate.index);
      candidate = undefined;
    }
    if (score < ULTRASONIC.listen.chirpThreshold) return;
    if (!candidate || score > candidate.score) candidate = { index, score };
  };

  const found = (index: number) => {
    listener.onChirp?.(index);
    // しばらくチャープを聞いていなかったら (聞き始めたばかりなど)、1 つ前のフレームも読む。
    // そのころにはまだ聞いていなかった記号は、読めなかったものになる。
    const first = lastChirp === undefined || index - lastChirp > layout.frame * 1.5;
    lastChirp = index;
    const starts = first ? [index - layout.frame, index] : [index];
    const added = starts.map((start) => ({
      start,
      symbols: Array.from({ length: ULTRASONIC.symbols }, (): SymbolReading => null),
      read: Array.from({ length: ULTRASONIC.symbols }, () => false),
    }));
    frames = [...frames, ...added].slice(-ULTRASONIC.listen.frames);
  };

  // 届いた記号を読み、そろったら部屋の名前を読む。
  const readSymbols = () => {
    let changed = false;
    for (const frame of frames) {
      for (let k = 0; k < ULTRASONIC.symbols; k++) {
        if (frame.read[k]) continue;
        const from = frame.start + layout.symbolAt(k) + layout.ramp;
        if (from + window > received) continue;
        frame.read[k] = true;
        // 聞き始める前の音と、古すぎて覚えていない音は読めない。
        if (from < 0 || received - from > HISTORY) continue;
        frame.symbols[k] = readSymbol(copy(from, window), sampleRate, k);
        changed ||= frame.symbols[k] !== null;
      }
    }
    if (!changed) return;
    const readings = frames.map((frame) => frame.symbols);
    const count = heardSymbols(readings);
    if (count > heard) {
      heard = count;
      listener.onProgress?.(heard, ULTRASONIC.symbols);
    }
    // まず一番新しいフレームだけで読む。前のフレームの読み違いに引きずられず、きれいに聞こえた 1 回で入れるように。
    // 読めなければ、ほかのフレームと足し合わせて読む。
    const room = decodeReadings([readings.at(-1)!]) ?? decodeReadings(readings);
    if (room) listener.onRoom?.(room);
  };

  return {
    push: (samples) => {
      const filtered = highpass(samples);
      for (let n = 0; n < filtered.length; n++) history[(received + n) % HISTORY] = filtered[n];
      received += filtered.length;
      correlate();
      readSymbols();
    },
  };
}

// 1 回の畳み込みで、チャープの長さと同じくらい先まで調べられる長さ。小さすぎると畳み込みの回数が増えて遅い。
function fftSizeFor(templateLength: number): number {
  return Math.max(MIN_FFT_SIZE, powerOfTwoAtLeast(2 * templateLength));
}

function powerOfTwoAtLeast(value: number): number {
  let size = 1;
  while (size < value) size *= 2;
  return size;
}

/** 1 つの記号の音から、16 本の高さの強さを測る。いちばん強い高さが目立たなければ、読めなかったとして null。 */
export function readSymbol(samples: Float32Array, sampleRate: number, position = 0): SymbolReading {
  const { count } = ULTRASONIC.tone;
  const energies = new Float64Array(count);
  for (let k = 0; k < count; k++) {
    energies[k] = toneEnergy(samples, 0, samples.length, toneHz(k, position), sampleRate);
  }
  const sorted = Array.from(energies).sort((a, b) => b - a);
  if (!(sorted[0] > 0) || sorted[0] < sorted[1] * ULTRASONIC.listen.toneMargin) return null;
  const total = sorted.reduce((sum, value) => sum + value, 0);
  return energies.map((value) => value / total);
}

// 12 個の記号のうち、どれかのフレームで一度でも読めたものの数。
function heardSymbols(frames: readonly SymbolReading[][]): number {
  let count = 0;
  for (let k = 0; k < ULTRASONIC.symbols; k++) {
    if (frames.some((frame) => frame[k] !== null)) count += 1;
  }
  return count;
}

/** フレームごとの読み取りを足し合わせて、部屋の名前を読む。どこかの記号が一度も読めていなければ undefined。 */
export function decodeReadings(frames: readonly SymbolReading[][]): string | undefined {
  const symbols: number[] = [];
  for (let k = 0; k < ULTRASONIC.symbols; k++) {
    const sum = new Float64Array(ULTRASONIC.tone.count);
    let heard = false;
    for (const frame of frames) {
      const reading = frame[k];
      if (!reading) continue;
      heard = true;
      for (let tone = 0; tone < sum.length; tone++) sum[tone] += reading[tone];
    }
    if (!heard) return undefined;
    symbols.push(sum.indexOf(Math.max(...sum)));
  }
  return decodeRoom(symbols);
}

// 高速フーリエ変換 (基数 2)。長さは 2 のべき乗に限る。チャープを探すときの畳み込みを速くするのに使う。

export type Fft = {
  size: number;
  /** re と im をその場で変換する。inverse なら逆変換 (1 / size 倍まで済ませる)。 */
  transform: (re: Float64Array, im: Float64Array, inverse?: boolean) => void;
};

export function createFft(size: number): Fft {
  if (size < 2 || (size & (size - 1)) !== 0) throw new RangeError("FFT の長さは 2 のべき乗にする");
  const bits = Math.log2(size);
  const reversed = new Uint32Array(size);
  for (let index = 0; index < size; index++) {
    let value = 0;
    for (let bit = 0; bit < bits; bit++) value = (value << 1) | ((index >>> bit) & 1);
    reversed[index] = value;
  }
  const cos = new Float64Array(size / 2);
  const sin = new Float64Array(size / 2);
  for (let index = 0; index < size / 2; index++) {
    cos[index] = Math.cos((2 * Math.PI * index) / size);
    sin[index] = Math.sin((2 * Math.PI * index) / size);
  }

  return {
    size,
    transform: (re, im, inverse = false) => {
      for (let index = 0; index < size; index++) {
        const other = reversed[index];
        if (other <= index) continue;
        [re[index], re[other]] = [re[other], re[index]];
        [im[index], im[other]] = [im[other], im[index]];
      }
      const sign = inverse ? 1 : -1;
      for (let half = 1; half < size; half *= 2) {
        const stride = size / (half * 2);
        for (let start = 0; start < size; start += half * 2) {
          for (let k = 0; k < half; k++) {
            const wr = cos[k * stride];
            const wi = sign * sin[k * stride];
            const a = start + k;
            const b = a + half;
            const tr = re[b] * wr - im[b] * wi;
            const ti = re[b] * wi + im[b] * wr;
            re[b] = re[a] - tr;
            im[b] = im[a] - ti;
            re[a] += tr;
            im[a] += ti;
          }
        }
      }
      if (inverse) {
        for (let index = 0; index < size; index++) {
          re[index] /= size;
          im[index] /= size;
        }
      }
    },
  };
}

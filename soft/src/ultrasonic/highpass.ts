// 低い音を削るフィルタ (4 次のバターワース。2 次の双 2 次フィルタを 2 段つなぐ)。
// マイクの音から曲・声・手拍子の大きな低い音を除き、超音波の帯域だけを調べるのに使う。

export type Highpass = (samples: Float32Array) => Float32Array;

// 4 次のバターワースを 2 次 2 段に分けたときの、それぞれの Q。
const STAGE_Q = [0.5412, 1.3066];

export function createHighpass(hz: number, sampleRate: number): Highpass {
  const stages = STAGE_Q.map((q) => stage(hz, q, sampleRate));
  return (samples) => {
    let out = samples;
    for (const filter of stages) out = filter(out);
    return out;
  };
}

// RBJ のオーディオ EQ クックブックの式によるハイパス。前のサンプルを覚えて、続けて呼べるようにする。
function stage(hz: number, q: number, sampleRate: number): Highpass {
  const w = (2 * Math.PI * hz) / sampleRate;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  const b0 = (1 + cos) / 2 / a0;
  const b1 = -(1 + cos) / a0;
  const b2 = b0;
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  let [x1, x2, y1, y2] = [0, 0, 0, 0];
  return (samples) => {
    const out = new Float32Array(samples.length);
    for (let n = 0; n < samples.length; n++) {
      const x = samples[n];
      const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
      [x2, x1, y2, y1] = [x1, x, y1, y];
      out[n] = y;
    }
    return out;
  };
}

import { describe, expect, it } from "vite-plus/test";

import { ULTRASONIC } from "#/config";
import { encodeRoom } from "#/ultrasonic/code";
import { createReceiver } from "#/ultrasonic/receiver";
import { frameLayout, renderFrame } from "#/ultrasonic/signal";

const ROOM = "k7x2pq";

// 決まった種から作る乱数。テストの結果が毎回同じになるように。
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32 - 0.5;
  };
}

type Mix = {
  sampleRate?: number;
  frames?: number;
  /** フレームの前に入れる無音のサンプル数。 */
  lead?: number;
  /** 超音波の大きさ。 */
  level?: number;
  /** 白色雑音の大きさ。 */
  noise?: number;
  /** f 番目のフレームの k 番目の記号を休むか。 */
  rests?: (f: number, k: number) => boolean;
};

// 超音波のフレームに、大きな低い音 (曲のかわり) と雑音を混ぜた音を作る。
function mix({
  sampleRate = 48_000,
  frames = 3,
  lead = 1234,
  level = 0.05,
  noise = 0.02,
  rests,
}: Mix) {
  const symbols = encodeRoom(ROOM)!;
  const layout = frameLayout(sampleRate);
  const length = lead + frames * layout.frame + sampleRate;
  const out = new Float32Array(length);
  const starts: number[] = [];
  for (let f = 0; f < frames; f++) {
    const start = lead + f * layout.frame;
    starts.push(start);
    const frame = renderFrame(symbols, sampleRate, (k) => rests?.(f, k) ?? false);
    for (let n = 0; n < frame.length; n++) out[start + n] += frame[n] * level;
  }
  const next = random(42);
  for (let n = 0; n < length; n++) {
    // 曲のかわりに、超音波よりずっと大きい低い音を重ねる。
    out[n] += 0.6 * Math.sin((2 * Math.PI * 220 * n) / sampleRate);
    out[n] += 0.3 * Math.sin((2 * Math.PI * 3_100 * n) / sampleRate);
    out[n] += noise * next();
  }
  return { out, starts };
}

function listen(samples: Float32Array, sampleRate = 48_000) {
  const chirps: number[] = [];
  const rooms: string[] = [];
  const receiver = createReceiver(sampleRate, {
    onChirp: (index) => chirps.push(index),
    onRoom: (room) => rooms.push(room),
  });
  // マイクからは 128 サンプルずつ届く。
  for (let start = 0; start < samples.length; start += 128) {
    receiver.push(samples.subarray(start, start + 128));
  }
  return { chirps, rooms };
}

function expectNear(found: number[], starts: number[], sampleRate: number) {
  expect(found).toHaveLength(starts.length);
  found.forEach((index, f) => {
    const ms = ((index - starts[f]) * 1000) / sampleRate;
    expect(ms).toBeGreaterThanOrEqual(0);
    expect(ms).toBeLessThan(0.5);
  });
}

// 聞き始めてから部屋の名前が読めるまでの秒数。from は、音のどこから聞き始めるか (サンプルの番号)。
function secondsToRoom(samples: Float32Array, from: number, sampleRate = 48_000) {
  let pushed = 0;
  let at: number | undefined;
  const progress: number[] = [];
  const receiver = createReceiver(sampleRate, {
    onRoom: () => (at ??= pushed),
    onProgress: (heard) => progress.push(heard),
  });
  for (let start = from; start < samples.length && at === undefined; start += 128) {
    const chunk = samples.subarray(start, start + 128);
    pushed += chunk.length;
    receiver.push(chunk);
  }
  return { seconds: at === undefined ? undefined : at / sampleRate, progress };
}

describe("createReceiver", () => {
  it("大きな曲の音に混ざっていても、部屋の名前を読める", () => {
    const { out } = mix({});
    expect(listen(out).rooms).toContain(ROOM);
  });

  it("チャープの始まりを、0.5 ミリ秒より細かく見つける", () => {
    // 低い音を削るフィルタのぶんだけ、少し遅れて見つかる。
    const { out, starts } = mix({});
    expectNear(listen(out).chirps, starts, 48_000);
  });

  it("44.1kHz のマイクでも読める", () => {
    const { out, starts } = mix({ sampleRate: 44_100 });
    const heard = listen(out, 44_100);
    expectNear(heard.chirps, starts, 44_100);
    expect(heard.rooms).toContain(ROOM);
  });

  it.each([96_000, 192_000])("サンプリング周波数が高いマイク (%d Hz) でも読める", (sampleRate) => {
    const { out, starts } = mix({ sampleRate });
    const heard = listen(out, sampleRate);
    expectNear(heard.chirps, starts, sampleRate);
    expect(heard.rooms).toContain(ROOM);
  });

  it("譜面の隙間を避けて休んだ記号は、ほかのフレームで補って読む", () => {
    // 1 つめのフレームは前半を、2 つめは後半を休む。どちらか 1 つだけでは読めない。
    const half = ULTRASONIC.symbols / 2;
    const { out } = mix({ frames: 2, rests: (f, k) => (f === 0 ? k < half : k >= half) });
    const { rooms } = listen(out);
    expect(rooms).toEqual([ROOM]);
  });

  it("雑音だけなら、チャープも部屋も見つけない", () => {
    const { out } = mix({ level: 0, noise: 0.3 });
    const heard = listen(out);
    expect(heard.chirps).toEqual([]);
    expect(heard.rooms).toEqual([]);
  });

  it("一瞬の大きな雑音で記号がかき消されても、何度か聞けば読める", () => {
    const sampleRate = 48_000;
    const { out, starts } = mix({ frames: 4 });
    const layout = frameLayout(sampleRate);
    const next = random(7);
    // フレームごとに別の記号に、超音波より大きな雑音 (叩いた音のかわり) をかぶせる。
    starts.forEach((start, f) => {
      for (const k of [f, f + 4, f + 8]) {
        const from = start + layout.symbolAt(k);
        for (let n = 0; n < layout.symbol; n++) out[from + n] += 0.5 * next();
      }
    });
    expect(listen(out).rooms).toContain(ROOM);
  });

  it.each([0.02, 0.3, 0.5, 0.8, 0.98])(
    "フレームのどこ (%f) から聞き始めても、1 フレームと少しで読める",
    (phase) => {
      const sampleRate = 48_000;
      const layout = frameLayout(sampleRate);
      const { out, starts } = mix({ frames: 4 });
      const { seconds } = secondsToRoom(out, starts[0] + Math.round(layout.frame * phase));
      // 1 フレームの長さ + 畳み込みとチャープを決めるまでの遅れ。
      expect(seconds).toBeDefined();
      expect(seconds!).toBeLessThan(layout.frame / sampleRate + 0.35);
    },
  );

  it("読めた記号の数を、増えるたびに知らせる", () => {
    const { out, starts } = mix({ frames: 3 });
    const { progress } = secondsToRoom(out, starts[0] + 20_000);
    expect(progress.at(-1)).toBe(ULTRASONIC.symbols);
    expect(progress).toEqual([...progress].sort((a, b) => a - b));
    expect(new Set(progress).size).toBe(progress.length);
  });
});

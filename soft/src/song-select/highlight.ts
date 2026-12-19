import { SONG_PREVIEW } from "#/config";
import type { Audio } from "#/autochart/onset";

// 曲の聞きどころ (サビのあたり) を、波形から探す。ブラウザに頼らないので、テストで確かめられる。
// サビは曲の中でいちばん音が厚く、大きい状態がしばらく続くことが多い。
// そこで、短い区間ごとの音の大きさ (dB) を求め、決まった長さで平均がいちばん大きいところを選ぶ。

export type HighlightOptions = {
  /** 流す長さのミリ秒。 */
  lengthMs?: number;
  /** 小節の頭に合わせるときの、曲のテンポと最初の小節の頭のミリ秒。なければ区間ごとに探す。 */
  bpm?: number;
  firstBarMs?: number;
};

/** 聞きどころの頭のミリ秒。曲が短くて選べなければ 0 (頭から)。 */
export function findHighlight(audio: Audio, options: HighlightOptions = {}): number {
  const { lengthMs = SONG_PREVIEW.lengthMs, bpm, firstBarMs } = options;
  const { frameMs, skipRatio, riseWeight, riseMs } = SONG_PREVIEW;
  const loudness = loudnessDb(audio, frameMs);
  const durationMs = loudness.length * frameMs;
  if (durationMs <= lengthMs) return 0;

  // 区間 [from, to) の平均を素早く出すため、頭からの和を持っておく。
  const sums = new Float64Array(loudness.length + 1);
  for (let index = 0; index < loudness.length; index++) {
    sums[index + 1] = sums[index] + loudness[index];
  }
  const mean = (fromMs: number, toMs: number): number => {
    const from = clamp(Math.round(fromMs / frameMs), 0, loudness.length);
    const to = clamp(Math.round(toMs / frameMs), 0, loudness.length);
    return to > from ? (sums[to] - sums[from]) / (to - from) : 0;
  };
  const score = (startMs: number): number => {
    const body = mean(startMs, startMs + lengthMs);
    // 直前より大きくなったところほど、盛り上がりの入りらしい。曲の頭では比べる相手がないので足さない。
    const rise =
      startMs >= riseMs ? mean(startMs, startMs + riseMs) - mean(startMs - riseMs, startMs) : 0;
    return body + riseWeight * Math.max(0, rise);
  };

  const latest = durationMs - lengthMs;
  // 出だしは飛ばす。ただし、飛ばすと選べるところがなくなる短い曲では飛ばさない。
  const earliest = Math.min(durationMs * skipRatio, latest);
  const candidates = startCandidates(earliest, latest, frameMs, bpm, firstBarMs);
  let best = 0;
  let bestScore = -Infinity;
  for (const startMs of candidates) {
    const value = score(startMs);
    // 同じくらいなら、早いほうを選ぶ (盛り上がりの頭に近い)。
    if (value > bestScore + 1e-9) {
      bestScore = value;
      best = startMs;
    }
  }
  return best;
}

/**
 * 頭を startMs、長さを lengthMs で切り出した波形。入りと終わりの fadeMs で音量を 0 から上げ、0 まで下げる。
 * そのまま繰り返し流しても、つなぎ目でぷつっと鳴らない。
 */
export function cutExcerpt(
  audio: Audio,
  startMs: number,
  lengthMs: number,
  fadeMs: number,
): Float32Array<ArrayBuffer>[] {
  const { channels, sampleRate } = audio;
  const total = channels[0]?.length ?? 0;
  const from = clamp(Math.round((startMs / 1000) * sampleRate), 0, total);
  const to = clamp(from + Math.round((lengthMs / 1000) * sampleRate), from, total);
  const length = to - from;
  // 切り出しが短いときは、フェードが半分を超えないようにする。
  const fade = Math.min(Math.round((fadeMs / 1000) * sampleRate), Math.floor(length / 2));
  return channels.map((channel) => {
    const out = new Float32Array(channel.subarray(from, to));
    for (let index = 0; index < fade; index++) {
      const level = index / fade;
      out[index] *= level;
      out[length - 1 - index] *= level;
    }
    return out;
  });
}

/** 区間ごとの音の大きさ (dBFS)。チャンネルは平均してから測る。小さすぎる音は floorDb にそろえる。 */
export function loudnessDb({ channels, sampleRate }: Audio, frameMs: number): Float32Array {
  const total = channels[0]?.length ?? 0;
  const frameSize = Math.max(1, Math.round((frameMs / 1000) * sampleRate));
  const frames = Math.floor(total / frameSize);
  const result = new Float32Array(frames);
  // 1 区間に数千サンプルあるので、間引いて測っても大きさはほとんど変わらない。読み込みを待たせないため 4 つおきに見る。
  const stride = 4;
  for (let frame = 0; frame < frames; frame++) {
    let sum = 0;
    let count = 0;
    for (let index = frame * frameSize; index < (frame + 1) * frameSize; index += stride) {
      let value = 0;
      for (const channel of channels) value += channel[index];
      value /= channels.length;
      sum += value * value;
      count++;
    }
    const db = 10 * Math.log10(sum / count + 1e-12);
    result[frame] = Math.max(SONG_PREVIEW.floorDb, db);
  }
  return result;
}

// 頭の候補。小節がわかれば小節の頭だけ、わからなければ区間ごと。
function startCandidates(
  earliest: number,
  latest: number,
  frameMs: number,
  bpm: number | undefined,
  firstBarMs: number | undefined,
): number[] {
  const candidates: number[] = [];
  if (bpm && bpm > 0 && firstBarMs !== undefined) {
    const barMs = (60_000 / bpm) * 4;
    const first = Math.ceil((earliest - firstBarMs) / barMs);
    for (let bar = first; firstBarMs + bar * barMs <= latest; bar++) {
      const startMs = firstBarMs + bar * barMs;
      if (startMs >= 0) candidates.push(startMs);
    }
    if (candidates.length > 0) return candidates;
  }
  for (
    let startMs = Math.ceil(earliest / frameMs) * frameMs;
    startMs <= latest;
    startMs += frameMs
  ) {
    candidates.push(startMs);
  }
  return candidates.length > 0 ? candidates : [0];
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

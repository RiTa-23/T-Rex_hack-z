import { frameAt, peakNear, type Band, type Onsets } from "#/autochart/onset";
import { chordChangeAt } from "#/autochart/tempo";
import { APPROACH_MS, PARTS, type PartId } from "#/config";
import { STEPS_PER_BAR } from "#/score/chart";

// 立ち上がりを 8 分音符の位置にそろえ、楽器に振り分けて、chart.ts の形の小節の並びにする。
//
// 太鼓は低い音 (バスドラム)、トライアングルは高い音 (ハイハットなど)、カスタネットは中くらいの鋭い音 (スネアやクラップ)。
// ハンドベルは和音が変わるところ (小節の頭やサビの入り) で鳴らす。

export type Bars = Record<PartId, string[]>;

/** 1 小節に置くノーツの数の上限。叩けないほど密にならないよう、パートごとに決める。 */
export const BAR_LIMITS: Record<PartId, number> = {
  taiko: 4,
  handbell: 2,
  castanets: 3,
  triangle: 3,
};
/** 同じ 8 分音符で同時に叩くパートの数の上限。 */
export const CHORD_LIMIT = 2;
/** ノーツを置く強さの下限。パートごとの強さは、曲の中でかなり強い立ち上がりを 1 としている。 */
const THRESHOLD = 0.45;
/** 拍の裏 (8 分の裏) の強さに掛ける倍率。叩きやすいよう、拍の頭を選びやすくする。 */
const OFFBEAT_WEIGHT = 0.75;
/**
 * 隣の帯の強さのうち、どれだけを割り引くか。太鼓は中くらいの帯、トライアングルとカスタネットはその隣の帯から引く。
 * 太鼓を強く割り引くと、ギターやベースと同時に鳴るバスドラムまで消えてしまうので、少し弱めにしている。
 */
const LEAK_DISCOUNT = { taiko: 0.4, triangle: 0.5, castanets: 0.5 } as const;
/** パートの強さを 1 とする立ち上がりの順位 (上から何割のところか)。 */
const REFERENCE_QUANTILE = 0.9;
/**
 * どのパートにも、4 パートの平均のこの割合まではノーツを置く。
 * 曲によっては、ある楽器の音がほとんど拾えず、その楽器の人が演奏中ずっと待つだけになるため。
 */
export const MIN_SHARE = 0.7;
/** どのパートにも、音が鳴っている小節 1 つあたりこの数まではノーツを置く。曲全体が静かでも、待つだけの人を出さないため。 */
export const MIN_NOTES_PER_BAR = 1;
/** 少ないパートに足すときの、強さの下限。ふつうに置く THRESHOLD より下げ、弱い立ち上がりも拾う。 */
export const FILL_THRESHOLD = 0.15;
/** 少ないパートに足すのは、音の大きさ (barLoudness) がこれ以上の小節だけ。静かなところにノーツを並べないため。 */
export const FILL_MIN_LOUDNESS = 0.3;

export function assignParts(onsets: Onsets, bpm: number, firstBarMs: number): Bars {
  const stepMs = 60_000 / bpm / 2;
  const barMs = stepMs * STEPS_PER_BAR;
  const barCount = Math.max(1, Math.floor((onsets.durationMs - firstBarMs) / barMs));
  const stepCount = barCount * STEPS_PER_BAR;
  const radius = (stepMs / 4) * (onsets.frameRate / 1000);
  const timeOf = (step: number) => firstBarMs + step * stepMs;

  const band = (name: Band) =>
    normalize(
      Array.from({ length: stepCount }, (_, step) =>
        peakNear(onsets.envelope[name], frameAt(onsets, timeOf(step)), radius),
      ),
    );
  const low = band("low");
  const mid = band("mid");
  const high = band("high");
  const chord = normalize(
    Array.from({ length: stepCount }, (_, step) =>
      // ハンドベルは拍の頭だけ。和音が変わるのは、たいてい拍の頭。
      step % 2 === 0 ? chordChangeAt(onsets, timeOf(step), stepMs * 2) : 0,
    ),
  );
  const loudness = barLoudness(onsets, firstBarMs, barMs, barCount);

  // 鋭い音は、立ち上がりの瞬間にほかの帯にも少し漏れる。隣の帯のほうが強いところは、そちらの楽器の音とみなして割り引く。
  const discount = (own: number[], other: number[], ratio: number) =>
    own.map((value, step) => Math.max(0, value - ratio * other[step]));
  const strength: Record<PartId, number[]> = {
    taiko: discount(low, mid, LEAK_DISCOUNT.taiko),
    triangle: discount(high, mid, LEAK_DISCOUNT.triangle),
    castanets: discount(mid, low, LEAK_DISCOUNT.castanets),
    handbell: chord,
  };
  const weighted = Object.fromEntries(
    PARTS.map(({ id }) => [
      id,
      strength[id].map(
        (value, step) =>
          value *
          loudness[Math.floor(step / STEPS_PER_BAR)] *
          (step % 2 === 0 ? 1 : OFFBEAT_WEIGHT),
      ),
    ]),
  ) as Record<PartId, number[]>;

  // 小節ごと・パートごとに、強いものから上限まで選ぶ。
  const picked = Object.fromEntries(
    PARTS.map(({ id }) => [id, Array.from({ length: stepCount }, () => false)]),
  ) as Record<PartId, boolean[]>;
  for (let bar = 0; bar < barCount; bar++) {
    for (const { id } of PARTS) {
      const steps = Array.from({ length: STEPS_PER_BAR }, (_, index) => bar * STEPS_PER_BAR + index)
        .filter((step) => weighted[id][step] >= THRESHOLD)
        .sort((a, b) => weighted[id][b] - weighted[id][a])
        .slice(0, BAR_LIMITS[id]);
      for (const step of steps) picked[id][step] = true;
    }
  }

  // 同時に叩くのは CHORD_LIMIT パートまで。強いものを残す。
  for (let step = 0; step < stepCount; step++) {
    const parts = PARTS.map(({ id }) => id)
      .filter((id) => picked[id][step])
      .sort((a, b) => weighted[b][step] - weighted[a][step]);
    for (const id of parts.slice(CHORD_LIMIT)) picked[id][step] = false;
  }

  // 最後の小節と、流し始めてすぐのところは、このあと決まりで上書きするので、足す先から外す。
  const lastHead = (barCount - 1) * STEPS_PER_BAR;
  let firstPlayable = 0;
  while (firstPlayable < stepCount && timeOf(firstPlayable) <= APPROACH_MS + stepMs)
    firstPlayable++;
  balanceParts(picked, weighted, loudness, { from: firstPlayable, to: lastHead });

  // 最後の小節は、頭で全員いっしょに叩いて終わる。
  for (const { id } of PARTS) {
    for (let step = lastHead; step < stepCount; step++) picked[id][step] = step === lastHead;
  }

  // 曲を流し始めてすぐのノーツは、レーンの上から流れてくる時間がないので置かない。
  // 最後の小節より後で消すので、とても短い曲では最後の全員のノーツも消え、譜面が空になる。
  for (let step = 0; step < Math.min(firstPlayable, stepCount); step++) {
    for (const { id } of PARTS) picked[id][step] = false;
  }

  return Object.fromEntries(
    PARTS.map(({ id }) => [
      id,
      Array.from({ length: barCount }, (_, bar) =>
        picked[id]
          .slice(bar * STEPS_PER_BAR, (bar + 1) * STEPS_PER_BAR)
          .map((on) => (on ? "x" : "."))
          .join(""),
      ),
    ]),
  ) as Bars;
}

/**
 * ノーツが少なすぎるパートに、強さが FILL_THRESHOLD 以上のところを強い順に足す。picked をそのまま書き換える。
 * 足す数の目安は、4 パートの平均の MIN_SHARE 倍と、音が鳴っている小節の数の MIN_NOTES_PER_BAR 倍の大きいほう。
 * BAR_LIMITS と CHORD_LIMIT は超えない (ほかのパートのノーツを押しのけはしない)。
 * 曲の一部に固まらないよう、そのパートのノーツが少ない小節から 1 つずつ足す。数が同じ小節どうしでは強いほうを先に。
 * 拍の頭を選びやすくするのは、weighted に OFFBEAT_WEIGHT が掛かっていることでそのまま効く。
 *
 * @param range 足してよい 8 分音符の範囲 (from 以上 to 未満)。数えるのもこの範囲だけ。
 */
export function balanceParts(
  picked: Record<PartId, boolean[]>,
  weighted: Record<PartId, number[]>,
  loudness: number[],
  range: { from: number; to: number },
): void {
  const { from, to } = range;
  if (to <= from) return;
  const ids = PARTS.map(({ id }) => id);
  const countIn = (id: PartId, start: number, end: number) => {
    let count = 0;
    for (let step = Math.max(from, start); step < Math.min(to, end); step++) {
      if (picked[id][step]) count++;
    }
    return count;
  };
  const together = (step: number) => ids.filter((id) => picked[id][step]).length;

  const firstBar = Math.floor(from / STEPS_PER_BAR);
  const endBar = Math.ceil(to / STEPS_PER_BAR);
  const bars = Array.from({ length: endBar - firstBar }, (_, index) => firstBar + index).filter(
    (bar) => loudness[bar] >= FILL_MIN_LOUDNESS,
  );
  const average = ids.reduce((sum, id) => sum + countIn(id, from, to), 0) / ids.length;
  const target = Math.ceil(Math.max(average * MIN_SHARE, bars.length * MIN_NOTES_PER_BAR));

  for (const id of ids) {
    let count = countIn(id, from, to);
    while (count < target) {
      // 小節ごとに、まだ置けるところでいちばん強いものを候補にし、そのパートのノーツが少ない小節を先に選ぶ。
      let best: { step: number; inBar: number; value: number } | undefined;
      for (const bar of bars) {
        const start = bar * STEPS_PER_BAR;
        const inBar = countIn(id, start, start + STEPS_PER_BAR);
        if (inBar >= BAR_LIMITS[id]) continue;
        if (best && inBar > best.inBar) continue;
        for (let step = Math.max(from, start); step < Math.min(to, start + STEPS_PER_BAR); step++) {
          const value = weighted[id][step];
          if (picked[id][step] || value < FILL_THRESHOLD || together(step) >= CHORD_LIMIT) continue;
          if (!best || inBar < best.inBar || value > best.value) best = { step, inBar, value };
        }
      }
      if (!best) break;
      picked[id][best.step] = true;
      count++;
    }
  }
}

// 曲の中でかなり強い立ち上がり (上から REFERENCE_QUANTILE のところ) が 1 になるように割る。
function normalize(values: number[]): number[] {
  const sorted = values.filter((value) => value > 0).sort((a, b) => a - b);
  const reference = sorted[Math.floor(sorted.length * REFERENCE_QUANTILE)] ?? 0;
  return reference > 0 ? values.map((value) => value / reference) : values.map(() => 0);
}

// 小節ごとの音の大きさを 0〜1 で。曲の中で大きいほうの小節を 1 とし、静かな小節ほど 0 に近い。
// 静かなところに細かい音を拾ってノーツを並べないよう、強さに掛ける。
function barLoudness(
  onsets: Onsets,
  firstBarMs: number,
  barMs: number,
  barCount: number,
): number[] {
  const means = Array.from({ length: barCount }, (_, bar) => {
    const from = Math.max(0, Math.floor(frameAt(onsets, firstBarMs + bar * barMs)));
    const to = Math.min(
      onsets.energy.length,
      Math.floor(frameAt(onsets, firstBarMs + (bar + 1) * barMs)),
    );
    let sum = 0;
    for (let frame = from; frame < to; frame++) sum += onsets.energy[frame];
    return to > from ? sum / (to - from) : 0;
  });
  const sorted = [...means].sort((a, b) => a - b);
  const loud = sorted[Math.floor(sorted.length * 0.75)] ?? 0;
  if (loud <= 0) return means.map(() => 1);
  // 2 乗して、少し静かなだけの小節より、はっきり静かな小節を強く減らす。
  return means.map((mean) => Math.min(1, mean / loud) ** 2);
}

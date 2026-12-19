// 五線譜の上の場所を決める計算。叩いた時刻を、左上から右下へ読む楽譜の上の位置に直す。

/** 長い休みの縮め方。ノーツの間が longerMs より長いところは、長さに関係なく asMs ぶんの幅にする。 */
export type StaffRest = { longerMs: number; asMs: number };

/** 時刻を、楽譜 1 ページの中の進み具合 (0 から 1) に直す関数。 */
export type StaffClock = (time: number) => number;

// from から to までを 1 ページにする時計を作る。noteTimes は譜面のノーツの時刻。
// ノーツが続くところは時間どおりに進み、長い休みは縮めるので、待ち時間で段が空かない。
export function createStaffClock(
  noteTimes: readonly number[],
  from: number,
  to: number,
  rest: StaffRest,
): StaffClock {
  const inside = noteTimes.filter((time) => time > from && time < to);
  const stops = [from, ...[...new Set(inside)].sort((a, b) => a - b), to];
  // stops[i] までの、縮めたあとの長さ。
  const lengths = [0];
  for (let index = 0; index + 1 < stops.length; index++) {
    const span = stops[index + 1] - stops[index];
    lengths.push(lengths[index] + (span > rest.longerMs ? rest.asMs : span));
  }
  const total = lengths[lengths.length - 1];

  return (time) => {
    if (!(total > 0) || time <= from) return 0;
    if (time >= to) return 1;
    // time より前にある最後の区切りを、二分探索で探す。
    let low = 0;
    let high = stops.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (stops[middle] <= time) low = middle;
      else high = middle;
    }
    const rate = (time - stops[low]) / (stops[high] - stops[low]);
    return (lengths[low] + (lengths[high] - lengths[low]) * rate) / total;
  };
}

// ページの中の進み具合 (0 から 1) を、何段目 (row) の、左からどれだけ (along。0 から 1) に直す。
// 右端まで行ったら、次の段の左端に移る。最後は、いちばん下の段の右端。
export function staffPlace(progress: number, rows: number): { row: number; along: number } {
  const scaled = Math.min(1, Math.max(0, progress)) * rows;
  const row = Math.min(rows - 1, Math.floor(scaled));
  return { row, along: scaled - row };
}

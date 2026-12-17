type Range = readonly [from: number, to: number];

// index 番目のものを置く x。ranges の区間の中だけに散らばらせる。
// 黄金比の小数ぶんずつ進める。次の番号がいつも広く空いたところに入るので、何個で止めても左右に散らばる。
export function spreadX(ranges: readonly Range[], index: number): number {
  const total = ranges.reduce((sum, [from, to]) => sum + to - from, 0);
  // 区間をつないだ 1 本の上の位置を、画面の x に直す。
  let rest = ((0.5 + index * 0.6180339887498949) % 1) * total;
  for (const [from, to] of ranges) {
    if (rest < to - from) return from + rest;
    rest -= to - from;
  }
  return ranges[ranges.length - 1][1];
}

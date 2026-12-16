import { describe, expect, it } from "vite-plus/test";

import { isInRhythm } from "#/cheer/rhythm";

const BEAT = 380;
/** 間隔の並びから、振った時刻の並びを作る。 */
const timesFrom = (...intervals: number[]) =>
  intervals.reduce((times, interval) => [...times, times[times.length - 1] + interval], [1000]);

describe("isInRhythm", () => {
  it("1 拍ごとでも 2 拍ごとでも合っている", () => {
    expect(isInRhythm(timesFrom(380, 380, 380, 380), BEAT)).toBe(true);
    expect(isInRhythm(timesFrom(760, 760, 760, 760), BEAT)).toBe(true);
  });

  it("戻しの速さが行きと違っても、往復が拍に合っていれば合っている", () => {
    // 2 拍で往復し、戻したあとに止まる。
    expect(isInRhythm(timesFrom(217, 543, 217, 543), BEAT)).toBe(true);
    // 1 拍で往復する。
    expect(isInRhythm(timesFrom(190, 190, 190, 190), BEAT)).toBe(true);
    expect(isInRhythm(timesFrom(150, 230, 150, 230), BEAT)).toBe(true);
  });

  it("戻しが検出されたりされなかったりしても合っている", () => {
    expect(isInRhythm(timesFrom(250, 510, 760, 250, 510), BEAT)).toBe(true);
  });

  it("往復が拍に合っていなければ、戻しの速さが違っても合っていない", () => {
    expect(isInRhythm(timesFrom(250, 816, 250, 816), BEAT)).toBe(false);
    expect(isInRhythm(timesFrom(260, 260, 260, 260), BEAT)).toBe(false);
  });

  it("少しのばらつきは合っているとみなす", () => {
    expect(isInRhythm(timesFrom(330, 430, 350, 400), BEAT)).toBe(true);
  });

  it("速すぎる・あいだの速さ・遅すぎるのは合っていない", () => {
    for (const interval of [100, 530, 1100]) {
      expect(isInRhythm(timesFrom(interval, interval, interval, interval), BEAT)).toBe(false);
    }
  });

  it("1 回だけ外しても途切れず、2 回外すと途切れる", () => {
    expect(isInRhythm(timesFrom(380, 530, 380, 380), BEAT)).toBe(true);
    expect(isInRhythm(timesFrom(380, 530, 530, 380), BEAT)).toBe(false);
  });

  it("振り始めは、決めた回数がそろうまで合っているとみなさない", () => {
    expect(isInRhythm([], BEAT)).toBe(false);
    expect(isInRhythm(timesFrom(380, 380), BEAT)).toBe(false);
    expect(isInRhythm(timesFrom(380, 380, 380), BEAT)).toBe(true);
  });

  it("古い振りは見ない", () => {
    expect(isInRhythm(timesFrom(530, 530, 530, 380, 380, 380, 380), BEAT)).toBe(true);
  });

  it("曲のテンポが変わると、合う間隔も変わる", () => {
    const times = timesFrom(500, 500, 500, 500);
    expect(isInRhythm(times, 500)).toBe(true);
    expect(isInRhythm(times, 375)).toBe(false);
  });
});

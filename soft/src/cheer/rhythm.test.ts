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

  it("少しのばらつきは合っているとみなす", () => {
    expect(isInRhythm(timesFrom(330, 430, 350, 400), BEAT)).toBe(true);
  });

  it("速すぎる・あいだの速さ・遅すぎるのは合っていない", () => {
    for (const interval of [200, 530, 1100]) {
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

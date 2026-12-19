import { describe, expect, test } from "vite-plus/test";
import { createStaffClock, staffPlace } from "./staff";

const rest = { longerMs: 2000, asMs: 1000 };

describe("createStaffClock", () => {
  test("ノーツが続くところは、時間どおりに進む", () => {
    const clock = createStaffClock([1000, 2000, 3000], 0, 4000, rest);
    expect(clock(0)).toBe(0);
    expect(clock(1000)).toBeCloseTo(0.25);
    expect(clock(2500)).toBeCloseTo(0.625);
    expect(clock(4000)).toBe(1);
  });

  test("長い休みは、決まった幅に縮める", () => {
    // 0 から 10000 の休みは 1000 ぶんになり、全体は 1000 + 1000 + 1000。
    const clock = createStaffClock([10000, 11000], 0, 12000, rest);
    expect(clock(5000)).toBeCloseTo(1 / 6);
    expect(clock(10000)).toBeCloseTo(1 / 3);
    expect(clock(11000)).toBeCloseTo(2 / 3);
  });

  test("休みの中でも、時刻の順に並ぶ", () => {
    const clock = createStaffClock([10000], 0, 11000, rest);
    expect(clock(2000)).toBeLessThan(clock(8000));
  });

  test("範囲の外は、端に寄せる", () => {
    const clock = createStaffClock([1000], 0, 2000, rest);
    expect(clock(-500)).toBe(0);
    expect(clock(9000)).toBe(1);
  });

  test("同じ時刻のノーツや範囲の外のノーツがあっても、同じ結果になる", () => {
    const clock = createStaffClock([-100, 1000, 1000, 2000, 9000], 0, 4000, rest);
    expect(clock(1000)).toBeCloseTo(0.25);
  });
});

describe("staffPlace", () => {
  test("左上から始まり、右端まで行ったら次の段に移る", () => {
    expect(staffPlace(0, 4)).toEqual({ row: 0, along: 0 });
    expect(staffPlace(0.125, 4)).toEqual({ row: 0, along: 0.5 });
    expect(staffPlace(0.25, 4)).toEqual({ row: 1, along: 0 });
    expect(staffPlace(0.875, 4)).toEqual({ row: 3, along: 0.5 });
  });

  test("最後は、いちばん下の段の右端", () => {
    expect(staffPlace(1, 4)).toEqual({ row: 3, along: 1 });
    expect(staffPlace(2, 4)).toEqual({ row: 3, along: 1 });
  });
});

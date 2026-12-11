import { describe, expect, it } from "vite-plus/test";

import { createClock } from "#/controller/clock";

// 手で進められる偽の時計。
const fakeNow = (start: number) => {
  let current = start;
  return { now: () => current, set: (time: number) => (current = time) };
};

describe("createClock", () => {
  it("作った時点が 0", () => {
    const fake = fakeNow(1234.5);
    expect(createClock(fake.now).elapsed()).toBe(0);
  });

  it("作ってからの経過秒を返す", () => {
    const fake = fakeNow(100);
    const clock = createClock(fake.now);
    fake.set(102.5);
    expect(clock.elapsed()).toBe(2.5);
  });

  it("読んだ回数や間隔に関係なく、元の時計との差だけで決まる", () => {
    const fake = fakeNow(10);
    const clock = createClock(fake.now);
    fake.set(11);
    clock.elapsed();
    clock.elapsed();
    // 途中で長く止まっても (フレーム落ち・タブが裏に回るなど)、次に読めば正しい値になる。
    fake.set(70);
    expect(clock.elapsed()).toBe(60);
  });

  it("既定では performance.now() を秒にして使う", () => {
    const clock = createClock();
    const elapsed = clock.elapsed();
    expect(elapsed).toBeGreaterThanOrEqual(0);
    expect(elapsed).toBeLessThan(1);
  });
});

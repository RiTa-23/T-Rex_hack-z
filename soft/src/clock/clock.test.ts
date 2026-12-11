import { describe, expect, it } from "vite-plus/test";

import { createClock } from "#/clock/clock";
import { fakeNow } from "#/clock/fake-now";

const setup = (startAt = 0) => {
  const fake = fakeNow(startAt);
  return { fake, clock: createClock(fake.now) };
};

describe("createClock", () => {
  it("start するまでは 0 のまま進まない", () => {
    const { fake, clock } = setup(100);
    fake.set(500);
    expect(clock.elapsed()).toBe(0);
  });

  it("start した時点が 0", () => {
    const { fake, clock } = setup(100);
    fake.set(1234.5);
    clock.start();
    expect(clock.elapsed()).toBe(0);
  });

  it("start してからの経過ミリ秒を返す", () => {
    const { fake, clock } = setup(100);
    clock.start();
    fake.set(102.5);
    expect(clock.elapsed()).toBe(2.5);
  });

  it("動いているときの start は何もしない", () => {
    const { fake, clock } = setup(100);
    clock.start();
    fake.set(130);
    clock.start();
    expect(clock.elapsed()).toBe(30);
  });

  it("読んだ回数や間隔に関係なく、元の時計との差だけで決まる", () => {
    const { fake, clock } = setup(10);
    clock.start();
    fake.set(11);
    clock.elapsed();
    clock.elapsed();
    // 途中で長く止まっても (フレーム落ち・タブが裏に回るなど)、次に読めば正しい値になる。
    fake.set(70);
    expect(clock.elapsed()).toBe(60);
  });
});

// テスト用。手で進められる偽の時計 (ミリ秒)。now を createClock に渡して使う。
export const fakeNow = (start = 0) => {
  let current = start;
  return { now: () => current, set: (time: number) => (current = time) };
};

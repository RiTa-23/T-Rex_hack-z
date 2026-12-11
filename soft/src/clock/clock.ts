export type Clock = {
  /** Clock を作ってからの経過秒。 */
  elapsed: () => number;
};

// ゲーム内のグローバル時間。作った瞬間を 0 として、止まらず進み続ける。
//
// 毎フレームの差分を足し込まず、元の時計との引き算で毎回求める。フレームが落ちたりタブが裏に
// 回ったりして読まれない間があっても、次に読んだときには正しい値に戻る。
// 元の時計 (now) は秒を返す関数。テストや、音の時計に替えたいときのために差し替えられる。
export function createClock(now: () => number = () => performance.now() / 1000): Clock {
  const origin = now();
  return { elapsed: () => now() - origin };
}

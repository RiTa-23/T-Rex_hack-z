export type Clock = {
  /** 動かし始める。すでに動いていたら何もしない。 */
  start: () => void;
  /** start してからの経過ミリ秒。start する前は 0 のまま。 */
  elapsed: () => number;
};

// ゲーム内のグローバル時間。start した瞬間を 0 として、止まらず進み続ける。
//
// 毎フレームの差分を足し込まず、元の時計との引き算で毎回求める。フレームが落ちたりタブが裏に
// 回ったりして読まれない間があっても、次に読んだときには正しい値に戻る。
// 元の時計 (now) はミリ秒を返す関数。テストや、音の時計に替えたいときのために差し替えられる。
export function createClock(now: () => number = () => performance.now()): Clock {
  let origin: number | undefined;
  return {
    start: () => {
      origin ??= now();
    },
    elapsed: () => (origin === undefined ? 0 : now() - origin),
  };
}

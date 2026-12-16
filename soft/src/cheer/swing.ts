import { CHEER } from "#/config";

/** 回転の速さ (度/秒) を、時刻 (ミリ秒) と一緒に順に渡す。 */
export type SwingDetector = (speed: number, time: number) => void;

// スマホの回転の速さから、ペンライトの振りを 1 回ずつ取り出す。
// 往復させて振ると、回転の速さは行きと帰りで 1 回ずつ山になり、折り返しで谷になる。
// 谷から山へ上がり始めたところを 1 振りとするので、往復は 2 振りと数える。
//
// 山と谷は決まった速さでは区切らず、直前の山や谷と比べて決める。
// 大きく振ると折り返しが一瞬になり、小さく振ると山が低くなるので、決まった値ではどちらかを取りこぼす。
export function createSwingDetector(onSwing: (time: number) => void): SwingDetector {
  const { minSpeed, fall, rise, minIntervalMs } = CHEER.swing;
  let swinging = false;
  /** 振っているあいだは山の高さ、折り返しを過ぎたら谷の深さ。 */
  let extreme = 0;
  let lastSwingAt = -Infinity;

  return (speed, time) => {
    if (swinging) {
      extreme = Math.max(extreme, speed);
      if (speed > extreme * fall) return;
      swinging = false;
      extreme = speed;
      return;
    }

    extreme = Math.min(extreme, speed);
    if (speed < Math.max(minSpeed, extreme * rise)) return;
    swinging = true;
    extreme = speed;
    // 手の震えなど、人が振るには速すぎるものは数えない。
    if (time - lastSwingAt < minIntervalMs) return;
    lastSwingAt = time;
    onSwing(time);
  };
}

// 同じ楽器を続けて鳴らすときに、前の音から最低限あける間隔 (秒)。
// 耳では区別できない短さにする。
export const MIN_RETRIGGER_SEC = 0.001;

/**
 * 同じ楽器を次に鳴らす時刻 (AudioContext の秒) を決める。
 *
 * Tone.js のシンセは、前に鳴らした時刻と同じか、それより前の時刻では鳴らせない (例外を投げる)。
 * AudioContext の時刻は一定の区切りでしか進まないので、続けて叩くと同じ時刻になることがある。
 * そのときは前の時刻より少しだけ後ろにずらす。
 */
export function nextStartTime(now: number, last: number | undefined): number {
  if (last === undefined) return now;
  return Math.max(now, last + MIN_RETRIGGER_SEC);
}

import { ULTRASONIC } from "#/config";

/** URL の ?ultrasonic=。1 で超音波モードを入れ、0 で切る。書いていなければ ULTRASONIC.enabled に従う。 */
export type UltrasonicSearch = { ultrasonic?: boolean };

export function readUltrasonic(search: Record<string, unknown>): UltrasonicSearch {
  // ?ultrasonic=1 はルーターが数の 1 として読む。true / "1" でも受け付ける。
  const value = search.ultrasonic;
  if (value === 1 || value === true || value === "1") return { ultrasonic: true };
  if (value === 0 || value === false || value === "0") return { ultrasonic: false };
  return {};
}

/** 超音波モードを使うか。 */
export function isUltrasonicOn(search: UltrasonicSearch): boolean {
  return search.ultrasonic ?? ULTRASONIC.enabled;
}

/**
 * スマホに渡す URL に付ける ?ultrasonic=。設定 (ULTRASONIC.enabled) と同じなら付けない。
 * 付けないほうが QR のマスが少なく、読み取りやすい。
 */
export function ultrasonicParam(ultrasonic: boolean): UltrasonicSearch {
  return ultrasonic === ULTRASONIC.enabled ? {} : { ultrasonic };
}

/** 次の画面へ引き継ぐ ?ultrasonic=。決まった値のときだけ付ける。 */
export function keepUltrasonic(search: UltrasonicSearch): UltrasonicSearch {
  return search.ultrasonic === undefined ? {} : { ultrasonic: search.ultrasonic };
}

import { VOLUME } from "#/config";

// 設定のポップアップで決めた音の大きさ。端末 (localStorage) に覚えておき、次に開いたときも同じ大きさで鳴らす。

let current: number | undefined;
const listeners = new Set<() => void>();

/** 保存してあった値を、音の大きさ (0 から 1) に直す。読めない値は既定の大きさにする。 */
export function parseVolume(stored: string | null): number {
  const value = stored === null || stored.trim() === "" ? NaN : Number(stored);
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : VOLUME.default;
}

/** つまみの位置 (0 から 1)。 */
export function getVolume(): number {
  current ??= load();
  return current;
}

export function setVolume(value: number): void {
  current = Math.min(1, Math.max(0, value));
  try {
    localStorage.setItem(VOLUME.storageKey, String(current));
  } catch {
    // 保存できなくても、この画面を開いているあいだは効く。
  }
  for (const listener of listeners) listener();
}

/** 大きさが変わったら呼ぶ。戻り値を呼ぶと、聞くのをやめる。 */
export function onVolumeChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** 音に掛ける倍率。つまみの位置を 2 乗して、小さいほうを細かく選べるようにする。 */
export function masterGain(): number {
  return getVolume() ** 2;
}

function load(): number {
  try {
    return parseVolume(localStorage.getItem(VOLUME.storageKey));
  } catch {
    return VOLUME.default;
  }
}

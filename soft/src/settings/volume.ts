import { VOLUME, type VolumeChannel } from "#/config";

// 設定のポップアップで決めた音の大きさ。端末 (localStorage) に覚えておき、次に開いたときも同じ大きさで鳴らす。

const current: Partial<Record<VolumeChannel, number>> = {};
const listeners = new Set<() => void>();

const keyOf = (channel: VolumeChannel) =>
  VOLUME.channels.find(({ id }) => id === channel)!.storageKey;

/** 保存してあった値を、音の大きさ (0 から 1) に直す。読めない値は既定の大きさにする。 */
export function parseVolume(stored: string | null): number {
  const value = stored === null || stored.trim() === "" ? NaN : Number(stored);
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : VOLUME.default;
}

/** つまみの位置 (0 から 1)。 */
export function getVolume(channel: VolumeChannel): number {
  return (current[channel] ??= load(channel));
}

export function setVolume(channel: VolumeChannel, value: number): void {
  const next = Math.min(1, Math.max(0, value));
  current[channel] = next;
  try {
    localStorage.setItem(keyOf(channel), String(next));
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
export function volumeGain(channel: VolumeChannel): number {
  return getVolume(channel) ** 2;
}

function load(channel: VolumeChannel): number {
  try {
    return parseVolume(localStorage.getItem(keyOf(channel)));
  } catch {
    return VOLUME.default;
  }
}

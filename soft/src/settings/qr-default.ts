import { JOIN_CODE } from "#/config";

// 設定の「QR を だす」。?qr= を書いていないときに、参加用の QR を出すかどうか。端末 (localStorage) に覚えておく。

let current: boolean | undefined;

/** 保存してあった値を読む。読めない値は既定 (JOIN_CODE.shownByDefault) にする。 */
export function parseQrDefault(stored: string | null): boolean {
  if (stored === "1") return true;
  if (stored === "0") return false;
  return JOIN_CODE.shownByDefault;
}

export function getQrDefault(): boolean {
  return (current ??= load());
}

export function setQrDefault(shown: boolean): void {
  current = shown;
  try {
    localStorage.setItem(JOIN_CODE.storageKey, shown ? "1" : "0");
  } catch {
    // 保存できなくても、この画面を開いているあいだは効く。
  }
}

function load(): boolean {
  try {
    return parseQrDefault(localStorage.getItem(JOIN_CODE.storageKey));
  } catch {
    return JOIN_CODE.shownByDefault;
  }
}

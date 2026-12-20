/** URL の ?qr=。0 で参加用の QR を出さず、1 で出す。書いていなければ設定 (QR を だす) に従う。 */
export type QrSearch = { qr?: boolean };

export function readQr(search: Record<string, unknown>): QrSearch {
  // ?qr=0 はルーターが数の 0 として読む。false / "0" でも受け付ける。
  const value = search.qr;
  if (value === 1 || value === true || value === "1") return { qr: true };
  if (value === 0 || value === false || value === "0") return { qr: false };
  return {};
}

/** 参加用の QR を出すか。書いていなければ fallback (設定の値) に従う。 */
export function isQrShown(search: QrSearch, fallback: boolean): boolean {
  return search.qr ?? fallback;
}

/** 次の画面へ引き継ぐ ?qr=。決まった値のときだけ付ける。 */
export function keepQr(search: QrSearch): QrSearch {
  return search.qr === undefined ? {} : { qr: search.qr };
}

/**
 * 出す・出さないを切り替えたあとの ?qr=。fallback (設定の値) と同じになるなら付けない。
 * URL を短く保つ。
 */
export function toggledQr(search: QrSearch, fallback: boolean): QrSearch {
  const next = !isQrShown(search, fallback);
  return { qr: next === fallback ? undefined : next };
}

/** 参加用の QR を出すかどうか。描画側が毎フレーム読むので、書き換えればその場で反映される。 */
export type JoinCodeSwitch = { shown: boolean };

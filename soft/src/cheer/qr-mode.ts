/** URL の ?qr=。0 で参加用の QR を出さず、1 か書いていなければ出す。 */
export type QrSearch = { qr?: boolean };

export function readQr(search: Record<string, unknown>): QrSearch {
  // ?qr=0 はルーターが数の 0 として読む。false / "0" でも受け付ける。
  const value = search.qr;
  if (value === 1 || value === true || value === "1") return { qr: true };
  if (value === 0 || value === false || value === "0") return { qr: false };
  return {};
}

/** 参加用の QR を出すか。書いていなければ出す。 */
export function isQrShown(search: QrSearch): boolean {
  return search.qr ?? true;
}

/** 次の画面へ引き継ぐ ?qr=。決まった値のときだけ付ける。 */
export function keepQr(search: QrSearch): QrSearch {
  return search.qr === undefined ? {} : { qr: search.qr };
}

/**
 * 出す・出さないを切り替えたあとの ?qr=。出すときは付けない (書いていなければ出すので)。
 * URL を短く保ち、`?qr=1` と書かれていたときも同じ形に戻す。
 */
export function toggledQr(search: QrSearch): QrSearch {
  return isQrShown(search) ? { qr: false } : { qr: undefined };
}

/** 参加用の QR を出すかどうか。描画側が毎フレーム読むので、書き換えればその場で反映される。 */
export type JoinCodeSwitch = { shown: boolean };

// 演奏した楽譜を印刷する画面 (/sheet)。

/**
 * 印刷する紙。A4 を横に置く。width と height は紙 1 枚の大きさ (5px で 1mm)。
 * resolution は絵にするときの倍率で、2 だとおよそ 250dpi になる。
 */
export const SHEET_PRINT = {
  width: 1485,
  height: 1050,
  resolution: 2,
  /** 演奏が終わったあと、演奏の画面でこのキーを押すと、印刷する画面を別のタブで開く。楽器のキー (PARTS) とぶつけない。 */
  key: "KeyP",
} as const;

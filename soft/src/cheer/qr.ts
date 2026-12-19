import { encode } from "uqr";

/** QR のマス。data[行][列] が true なら黒。size は一辺のマスの数で、まわりの余白も含む。 */
export type QrModules = { data: boolean[][]; size: number };

// 読み取りには、まわりに 4 マスの余白が要る。QR の一部として空けておき、URL の長さでマスの数が変わっても保つ。
// ゲーム画面の QR と参加用の QR (/join) で、同じ読み取りやすさにする。
export function qrModules(url: string): QrModules {
  const { data, size } = encode(url, { ecc: "M", border: 4 });
  return { data, size };
}

/**
 * 黒いマスを、SVG の path の d にする。1 マスを 1 の大きさとして書くので、viewBox は 0 0 size size。
 * 横に続く黒いマスは 1 本の長方形にまとめ、path を短くする。
 */
export function qrPath({ data }: QrModules): string {
  let d = "";
  for (const [row, line] of data.entries()) {
    let column = 0;
    while (column < line.length) {
      if (!line[column]) {
        column++;
        continue;
      }
      const start = column;
      while (column < line.length && line[column]) column++;
      d += `M${start} ${row}h${column - start}v1h${start - column}z`;
    }
  }
  return d;
}

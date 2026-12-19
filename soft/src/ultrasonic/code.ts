import { ULTRASONIC } from "#/config";

// 部屋の名前と、音で送る記号 (0 から 15 の数) の並びを行き来する。
//
// 送れるのは、createRoomName が作る形の名前 (英小文字で始まる、英小文字と数字の 6 文字) だけ。
// 36 進数として読むと 36⁶ ≒ 21.8 億 < 2³² なので 32 bit に収まる。そのうしろに誤り検出の CRC-16 を 16 bit 付け、
// 4 bit ずつ 12 個の記号にする。ほかの形の名前 (手で決めた ?room=test など) は送らない。QR で入ってもらう。

const CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
const ROOM = /^[a-z][a-z0-9]{5}$/;
const ROOM_LENGTH = 6;
const BITS_PER_SYMBOL = 4;

/** 部屋の名前を記号の並びにする。送れない名前なら undefined。 */
export function encodeRoom(room: string): number[] | undefined {
  if (!ROOM.test(room)) return undefined;
  let value = 0;
  for (const char of room) value = value * CHARS.length + CHARS.indexOf(char);
  const bytes = toBytes(value);
  const crc = crc16(bytes);
  return toSymbols([...bytes, crc >>> 8, crc & 0xff]);
}

/** 記号の並びを部屋の名前に戻す。CRC が合わない・形が違うときは undefined。 */
export function decodeRoom(symbols: readonly number[]): string | undefined {
  if (symbols.length !== ULTRASONIC.symbols) return undefined;
  if (symbols.some((symbol) => !Number.isInteger(symbol) || symbol < 0 || symbol > 15)) {
    return undefined;
  }
  const bytes: number[] = [];
  for (let index = 0; index < symbols.length; index += 2) {
    bytes.push((symbols[index] << BITS_PER_SYMBOL) | symbols[index + 1]);
  }
  const data = bytes.slice(0, 4);
  if (crc16(data) !== ((bytes[4] << 8) | bytes[5])) return undefined;
  let value = data.reduce((sum, byte) => sum * 256 + byte, 0);
  let room = "";
  for (let index = 0; index < ROOM_LENGTH; index++) {
    room = CHARS[value % CHARS.length] + room;
    value = Math.floor(value / CHARS.length);
  }
  // 36⁶ 以上の値は名前にならない。CRC がたまたま合ってしまったものとみなす。
  return value === 0 && ROOM.test(room) ? room : undefined;
}

/** CRC-16/CCITT-FALSE。 */
export function crc16(bytes: readonly number[]): number {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc;
}

function toBytes(value: number): number[] {
  return [24, 16, 8, 0].map((shift) => Math.floor(value / 2 ** shift) & 0xff);
}

function toSymbols(bytes: readonly number[]): number[] {
  return bytes.flatMap((byte) => [byte >>> BITS_PER_SYMBOL, byte & 0x0f]);
}

import { describe, expect, it } from "vite-plus/test";

import { createRoomName } from "#/cheer/room-name";
import { ULTRASONIC } from "#/config";
import { crc16, decodeRoom, encodeRoom } from "#/ultrasonic/code";

describe("encodeRoom / decodeRoom", () => {
  it("部屋の名前を記号にして、元に戻せる", () => {
    for (const room of ["a00000", "z99999", "abc123", "k7x2pq"]) {
      const symbols = encodeRoom(room)!;
      expect(symbols).toHaveLength(ULTRASONIC.symbols);
      expect(symbols.every((symbol) => symbol >= 0 && symbol <= 15)).toBe(true);
      expect(decodeRoom(symbols)).toBe(room);
    }
  });

  it("createRoomName が作る名前は、どれも送れる", () => {
    for (let index = 0; index < 200; index++) {
      const room = createRoomName();
      expect(decodeRoom(encodeRoom(room)!)).toBe(room);
    }
  });

  it("決まった形でない名前は送らない", () => {
    for (const room of ["test", "1abcde", "abcdefg", "ABCDEF", "ab_cde"]) {
      expect(encodeRoom(room)).toBeUndefined();
    }
  });

  it("記号が 1 つでも違えば読まない", () => {
    const symbols = encodeRoom("abc123")!;
    for (let k = 0; k < symbols.length; k++) {
      const broken = [...symbols];
      broken[k] = (broken[k] + 1) % 16;
      expect(decodeRoom(broken)).toBeUndefined();
    }
  });

  it("長さや値が決まった形でなければ読まない", () => {
    expect(decodeRoom([])).toBeUndefined();
    expect(decodeRoom(Array.from({ length: ULTRASONIC.symbols }, () => 16))).toBeUndefined();
  });
});

describe("crc16", () => {
  it("CRC-16/CCITT-FALSE の確認用の値になる", () => {
    const bytes = Array.from("123456789", (char) => char.charCodeAt(0));
    expect(crc16(bytes)).toBe(0x29b1);
  });
});

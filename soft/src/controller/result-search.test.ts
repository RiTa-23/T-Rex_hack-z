import { describe, expect, it } from "vite-plus/test";
import { readResultSearch } from "#/controller/result-search";

describe("リザルトの復帰先", () => {
  it("部屋、超音波設定、じぶんの曲の戻り先を読み取る", () => {
    expect(
      readResultSearch({ room: "abc123", ultrasonic: false, mySong: true, qr: false }),
    ).toEqual({
      room: "abc123",
      ultrasonic: false,
      mySong: true,
      qr: false,
    });
    expect(readResultSearch({ room: "abc123", ultrasonic: 1, mySong: "1" })).toEqual({
      room: "abc123",
      ultrasonic: true,
      mySong: true,
    });
  });
  it("不正な値を除き、通常の曲選択に戻す", () => {
    expect(readResultSearch({ room: "../invalid", ultrasonic: "invalid", mySong: "no" })).toEqual({
      mySong: false,
    });
  });
});

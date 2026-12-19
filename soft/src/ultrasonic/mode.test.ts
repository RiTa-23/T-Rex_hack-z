import { describe, expect, it } from "vite-plus/test";

import { ULTRASONIC } from "#/config";
import { isUltrasonicOn, keepUltrasonic, readUltrasonic, ultrasonicParam } from "#/ultrasonic/mode";

describe("readUltrasonic / isUltrasonicOn", () => {
  it("?ultrasonic=1 で入れ、0 で切る", () => {
    for (const value of [1, true, "1"]) {
      expect(isUltrasonicOn(readUltrasonic({ ultrasonic: value }))).toBe(true);
    }
    for (const value of [0, false, "0"]) {
      expect(isUltrasonicOn(readUltrasonic({ ultrasonic: value }))).toBe(false);
    }
  });

  it("書いていない・読めない値なら、設定に従う", () => {
    for (const search of [{}, { ultrasonic: "yes" }]) {
      expect(readUltrasonic(search)).toEqual({});
      expect(isUltrasonicOn(readUltrasonic(search))).toBe(ULTRASONIC.enabled);
    }
  });

  it("決まった値のときだけ次の画面へ引き継ぐ", () => {
    expect(keepUltrasonic({ ultrasonic: true })).toEqual({ ultrasonic: true });
    expect(keepUltrasonic({})).toEqual({});
  });
});

describe("ultrasonicParam", () => {
  it("設定と同じなら付けず、違うときだけ付ける", () => {
    expect(ultrasonicParam(ULTRASONIC.enabled)).toEqual({});
    expect(ultrasonicParam(!ULTRASONIC.enabled)).toEqual({ ultrasonic: !ULTRASONIC.enabled });
  });
});

describe("既定", () => {
  it("URL に何も書かなければ、超音波モードを使う", () => {
    expect(isUltrasonicOn(readUltrasonic({}))).toBe(true);
  });
});

import { describe, expect, it } from "vite-plus/test";

import { isQrShown, keepQr, readQr, toggledQr } from "#/cheer/qr-mode";

describe("readQr / isQrShown", () => {
  it("?qr=0 で出さず、1 で出す", () => {
    for (const value of [0, false, "0"]) {
      expect(isQrShown(readQr({ qr: value }))).toBe(false);
    }
    for (const value of [1, true, "1"]) {
      expect(isQrShown(readQr({ qr: value }))).toBe(true);
    }
  });

  it("書いていない・読めない値なら出す", () => {
    for (const search of [{}, { qr: "off" }, { qr: 2 }]) {
      expect(readQr(search)).toEqual({});
      expect(isQrShown(readQr(search))).toBe(true);
    }
  });
});

describe("keepQr", () => {
  it("決まった値のときだけ次の画面へ引き継ぐ", () => {
    expect(keepQr({ qr: false })).toEqual({ qr: false });
    expect(keepQr({ qr: true })).toEqual({ qr: true });
    expect(keepQr({})).toEqual({});
  });
});

describe("toggledQr", () => {
  it("出していれば消し、消していれば ?qr= を外して出す", () => {
    expect(toggledQr({})).toEqual({ qr: false });
    expect(toggledQr({ qr: true })).toEqual({ qr: false });
    expect(toggledQr({ qr: false })).toEqual({ qr: undefined });
    expect(isQrShown(toggledQr({ qr: false }))).toBe(true);
  });
});

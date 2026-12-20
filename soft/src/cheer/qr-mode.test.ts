import { describe, expect, it } from "vite-plus/test";

import { isQrShown, keepQr, readQr, toggledQr } from "#/cheer/qr-mode";

describe("readQr / isQrShown", () => {
  it("?qr=0 で出さず、1 で出す", () => {
    for (const value of [0, false, "0"]) {
      expect(isQrShown(readQr({ qr: value }), true)).toBe(false);
    }
    for (const value of [1, true, "1"]) {
      expect(isQrShown(readQr({ qr: value }), false)).toBe(true);
    }
  });

  it("書いていない・読めない値なら設定に従う", () => {
    for (const search of [{}, { qr: "off" }, { qr: 2 }]) {
      expect(readQr(search)).toEqual({});
      expect(isQrShown(readQr(search), true)).toBe(true);
      expect(isQrShown(readQr(search), false)).toBe(false);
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
  it("設定が出すなら、消すときだけ ?qr=0 を付ける", () => {
    expect(toggledQr({}, true)).toEqual({ qr: false });
    expect(toggledQr({ qr: true }, true)).toEqual({ qr: false });
    expect(toggledQr({ qr: false }, true)).toEqual({ qr: undefined });
  });

  it("設定が出さないなら、出すときだけ ?qr=1 を付ける", () => {
    expect(toggledQr({}, false)).toEqual({ qr: true });
    expect(toggledQr({ qr: false }, false)).toEqual({ qr: true });
    expect(toggledQr({ qr: true }, false)).toEqual({ qr: undefined });
  });
});

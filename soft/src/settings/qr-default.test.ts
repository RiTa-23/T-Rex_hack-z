import { describe, expect, it } from "vite-plus/test";

import { JOIN_CODE } from "#/config";
import { parseQrDefault } from "#/settings/qr-default";

describe("parseQrDefault", () => {
  it("1 で出し、0 で出さない", () => {
    expect(parseQrDefault("1")).toBe(true);
    expect(parseQrDefault("0")).toBe(false);
  });

  it("保存していない・読めない値は既定にする", () => {
    for (const stored of [null, "", "true"]) {
      expect(parseQrDefault(stored)).toBe(JOIN_CODE.shownByDefault);
    }
  });
});

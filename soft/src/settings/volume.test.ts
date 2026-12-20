import { expect, it } from "vite-plus/test";
import { VOLUME } from "#/config";
import { parseVolume } from "#/settings/volume";

it("保存した値を 0 から 1 の大きさとして読む", () => {
  expect(parseVolume("0.4")).toBe(0.4);
  expect(parseVolume("0")).toBe(0);
});

it("範囲の外の値は端に寄せる", () => {
  expect(parseVolume("3")).toBe(1);
  expect(parseVolume("-1")).toBe(0);
});

it("保存がないときや読めない値は既定の大きさにする", () => {
  expect(parseVolume(null)).toBe(VOLUME.default);
  expect(parseVolume("")).toBe(VOLUME.default);
  expect(parseVolume("おおきい")).toBe(VOLUME.default);
});

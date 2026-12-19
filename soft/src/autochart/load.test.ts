import { expect, it } from "vite-plus/test";

import { titleOf } from "#/autochart/load";

it("ファイルの名前から拡張子を除いて、曲の名前にする", () => {
  expect(titleOf("my song.mp3")).toBe("my song");
  expect(titleOf("きょく.final.wav")).toBe("きょく.final");
});

it("長すぎる名前は切り、名前がなければ「じぶんの きょく」にする", () => {
  expect(titleOf("abcdefghijklmnopqrstuvwxyz.mp3")).toBe("abcdefghijklmnop…");
  expect(titleOf(".mp3")).toBe("じぶんの きょく");
});

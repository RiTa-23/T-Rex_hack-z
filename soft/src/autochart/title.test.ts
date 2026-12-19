import { expect, it } from "vite-plus/test";

import { titleOf } from "#/autochart/title";

it("ファイルの名前から拡張子を除いて、曲の名前にする", () => {
  expect(titleOf("my song.mp3")).toBe("my song");
  expect(titleOf("きょく.final.wav")).toBe("きょく.final");
});

it("長すぎる名前は切り、名前がなければ「じぶんの きょく」にする", () => {
  expect(titleOf("abcdefghijklmnopqrstuvwxyz.mp3")).toBe("abcdefghijklmnop…");
  expect(titleOf(".mp3")).toBe("じぶんの きょく");
});

it("Mac の音楽 CD の曲 (.aiff) は、先頭のトラック番号を除く", () => {
  expect(titleOf("01 きょく.aiff")).toBe("きょく");
  expect(titleOf("3 Audio Track.aiff")).toBe("Audio Track");
  expect(titleOf("12-きょく.AIF")).toBe("きょく");
  // 番号だけなら残す。AIFF でなければ番号も曲名のうち。
  expect(titleOf("01.aiff")).toBe("01");
  expect(titleOf("99 Luftballons.mp3")).toBe("99 Luftballons");
});

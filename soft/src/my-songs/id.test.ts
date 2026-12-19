import { describe, expect, it } from "vite-plus/test";
import { isMySongId, newMySongId } from "#/my-songs/id";

describe("じぶんの曲の id", () => {
  it("作った id は my- と 16 進 8 文字で、毎回ちがう", () => {
    const ids = Array.from({ length: 50 }, newMySongId);
    for (const id of ids) expect(isMySongId(id)).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("形のちがうものは id とみなさない", () => {
    for (const value of [
      "my-0123abc",
      "my-0123abcde",
      "my-0123ABCD",
      "burning-heart",
      12345,
      undefined,
    ]) {
      expect(isMySongId(value)).toBe(false);
    }
  });
});

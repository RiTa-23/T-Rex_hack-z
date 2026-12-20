import { describe, expect, it } from "vite-plus/test";

import { createReader, createWriter, fromLetters, toLetters, type Coder } from "#/sheet-print/pack";

describe("createWriter / createReader", () => {
  const counts = [0, 1, 2, 7, 8, 255, 65_536, 2 ** 31 - 2];
  const offsets = [0, -1, 1, -40, 200, -70_000];
  const texts = ["", "abc", "じぶんの きょく", "漢字と emoji 🎵"];
  const pass = (io: Coder, write: boolean) => ({
    bits: Array.from({ length: 300 }, (_, index) =>
      io.bit(`bit${index % 3}`, write ? index % 7 === 0 : undefined),
    ),
    trees: Array.from({ length: 64 }, (_, value) => io.tree("tree", 6, write ? value : undefined)),
    counts: counts.map((value) => io.count("count", write ? value : undefined)),
    offsets: offsets.map((value) => io.offset("offset", write ? value : undefined)),
    texts: texts.map((value) => io.text("text", write ? value : undefined)),
  });

  it("書いた順に、同じ値を読める", () => {
    const writer = createWriter();
    const written = pass(writer, true);
    expect(pass(createReader(writer.finish()), false)).toEqual(written);
    expect(written.counts).toEqual(counts);
    expect(written.offsets).toEqual(offsets);
    expect(written.texts).toEqual(texts);
  });

  it("かたよった並びは、1 つ 1 ビットよりずっと短くなる", () => {
    const writer = createWriter();
    for (let index = 0; index < 4000; index++) writer.bit("rare", index % 50 === 0);
    expect(writer.finish().length).toBeLessThan(100);
  });
});

describe("toLetters", () => {
  it("どんな長さのバイト列も、元に戻せる", () => {
    for (const length of [0, 1, 2, 3, 64, 65]) {
      const bytes = Uint8Array.from({ length }, (_, index) => (index * 97 + 255) % 256);
      expect(fromLetters(toLetters(bytes))).toEqual(bytes);
    }
  });

  it("その字でない文字や、半端な長さは読まない", () => {
    expect(() => fromLetters("abc")).toThrow();
    expect(() => fromLetters("0")).toThrow();
    expect(() => fromLetters(":::")).toThrow();
  });
});

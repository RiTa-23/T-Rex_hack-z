import { describe, expect, it } from "vite-plus/test";

import {
  cheerRatio,
  parseBeat,
  parseLevel,
  parseTally,
  tallyCheers,
  type CheerReport,
} from "#/cheer/protocol";

describe("tallyCheers", () => {
  it("参加している人、振っている人、テンポに合っている人を数える", () => {
    const reports: (CheerReport | null | undefined)[] = [
      { level: "rhythm", at: 1000 },
      { level: "rhythm", at: 1000 },
      { level: "swing", at: 1000 },
      { level: "rest", at: 1000 },
      null,
      undefined,
    ];
    expect(tallyCheers(reports, 1000)).toEqual({ audience: 6, swinging: 3, inRhythm: 2 });
  });

  it("長く届いていない人は、参加したまま振っていないとみなす", () => {
    const reports: CheerReport[] = [{ level: "rhythm", at: 0 }];
    expect(tallyCheers(reports, 10_000)).toEqual({ audience: 1, swinging: 1, inRhythm: 1 });
    expect(tallyCheers(reports, 13_000)).toEqual({ audience: 1, swinging: 0, inRhythm: 0 });
  });
});

describe("cheerRatio", () => {
  it("振っている人のうち、テンポに合っている人の割合になる", () => {
    expect(cheerRatio({ audience: 100, swinging: 4, inRhythm: 3 })).toBe(0.75);
  });

  it("誰も振っていなければ 0", () => {
    expect(cheerRatio({ audience: 100, swinging: 0, inRhythm: 0 })).toBe(0);
  });
});

describe("届いた内容を読む", () => {
  it("決めた形なら読める", () => {
    expect(parseLevel('{"level":"rhythm"}')).toBe("rhythm");
    expect(parseBeat('{"beatMs":379.7}')).toBe(379.7);
    expect(parseTally('{"audience":3,"swinging":2,"inRhythm":1}')).toEqual({
      audience: 3,
      swinging: 2,
      inRhythm: 1,
    });
  });

  it.each([
    "",
    "こわれた",
    "null",
    "3",
    "{}",
    '{"level":"max"}',
    '{"beatMs":0}',
    '{"beatMs":"380"}',
  ])("決めた形でなければ捨てる: %s", (message) => {
    expect(parseLevel(message)).toBeUndefined();
    expect(parseBeat(message)).toBeUndefined();
    expect(parseTally(message)).toBeUndefined();
  });

  it("文字列でないものと、人数が負のものも捨てる", () => {
    expect(parseLevel(new ArrayBuffer(4))).toBeUndefined();
    expect(parseTally('{"audience":-1,"swinging":0,"inRhythm":0}')).toBeUndefined();
  });
});

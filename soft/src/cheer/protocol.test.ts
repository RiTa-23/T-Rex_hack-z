import { describe, expect, it } from "vite-plus/test";

import {
  ageStage,
  choosePart,
  parseLevel,
  parsePart,
  parsePing,
  parsePong,
  parseStage,
  parseTally,
  readPart,
  tallyCheers,
  type CheerReport,
  type CheerStage,
} from "#/cheer/protocol";

const stage: CheerStage = {
  phase: "playing",
  beatMs: 379.7,
  firstBarMs: 776,
  playInMs: -2000,
  gauge: 0.5,
  powerLeftMs: 3000,
  points: 120,
};

describe("tallyCheers", () => {
  it("参加している人、振っている人、テンポに合っている人を数える", () => {
    const reports: (CheerReport | null | undefined)[] = [
      { level: "rhythm", at: 1000, part: 3 },
      { level: "rhythm", at: 1000, part: 1 },
      { level: "swing", at: 1000, part: 2 },
      { level: "rest", at: 1000, part: 0 },
      null,
      undefined,
    ];
    expect(tallyCheers(reports, 1000)).toEqual({
      audience: 6,
      swinging: 3,
      inRhythm: 2,
      lights: "110000",
      parts: "312000",
    });
  });

  it("長く届いていない人は、参加したまま振っていないとみなす", () => {
    const reports: CheerReport[] = [{ level: "rhythm", at: 0 }];
    expect(tallyCheers(reports, 10_000)).toEqual({
      audience: 1,
      swinging: 1,
      inRhythm: 1,
      lights: "1",
      parts: "0",
    });
    expect(tallyCheers(reports, 13_000)).toEqual({
      audience: 1,
      swinging: 0,
      inRhythm: 0,
      lights: "0",
      parts: "0",
    });
  });
});

describe("choosePart", () => {
  it("初めての人には、いちばん少ない色を渡す", () => {
    expect(choosePart([])).toBe(0);
    expect(choosePart([0, 1])).toBe(2);
    expect(choosePart([0, 1, 2, 3, 0, 2])).toBe(1);
  });

  it("つなぎ直した人は、前と同じ色のままにする", () => {
    expect(choosePart([3, 3], 3)).toBe(3);
  });

  it("おかしな色を頼まれたら、少ない色を渡す", () => {
    expect(choosePart([0], 9)).toBe(1);
  });
});

describe("readPart", () => {
  it("PARTS の番号なら読める", () => {
    expect(readPart("2")).toBe(2);
  });

  it.each([null, undefined, "", "9", "-1", "1.5", "01"])(
    "決めた形でなければ捨てる: %s",
    (value) => {
      expect(readPart(value)).toBeUndefined();
    },
  );
});

describe("届いた内容を読む", () => {
  it("決めた形なら読める", () => {
    expect(parseLevel('{"level":"rhythm"}')).toBe("rhythm");
    expect(parseStage(JSON.stringify({ stage }))).toEqual(stage);
    expect(parseStage('{"stage":null}')).toBeNull();
    expect(parsePing('{"ping":12.5}')).toBe(12.5);
    expect(parsePong('{"pong":12.5}')).toBe(12.5);
    expect(parsePart('{"part":2}')).toBe(2);
    expect(
      parseTally('{"audience":3,"swinging":2,"inRhythm":1,"lights":"010","parts":"203"}'),
    ).toEqual({
      audience: 3,
      swinging: 2,
      inRhythm: 1,
      lights: "010",
      parts: "203",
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
    '{"part":9}',
  ])("決めた形でなければ捨てる: %s", (message) => {
    expect(parseLevel(message)).toBeUndefined();
    expect(parsePart(message)).toBeUndefined();
    expect(parseStage(message)).toBeUndefined();
    expect(parsePing(message)).toBeUndefined();
    expect(parseTally(message)).toBeUndefined();
  });

  it.each([
    { phase: "dancing" },
    { beatMs: 0 },
    { beatMs: "380" },
    { firstBarMs: -1 },
    { playInMs: "soon" },
    { gauge: 1.5 },
    { powerLeftMs: 0 },
    { points: -1 },
  ])("進み具合が決めた形でなければ捨てる: %o", (broken) => {
    expect(parseStage(JSON.stringify({ stage: { ...stage, ...broken } }))).toBeUndefined();
  });

  it("人数と丸の数が合わなければ捨てる", () => {
    expect(
      parseTally('{"audience":3,"swinging":0,"inRhythm":0,"lights":"00","parts":"000"}'),
    ).toBeUndefined();
    expect(
      parseTally('{"audience":2,"swinging":0,"inRhythm":0,"lights":"00","parts":"0"}'),
    ).toBeUndefined();
    expect(
      parseTally('{"audience":1,"swinging":0,"inRhythm":0,"lights":"0","parts":"9"}'),
    ).toBeUndefined();
  });

  it("文字列でないものと、人数が負のものも捨てる", () => {
    expect(parseLevel(new ArrayBuffer(4))).toBeUndefined();
    expect(
      parseTally('{"audience":-1,"swinging":0,"inRhythm":0,"lights":"","parts":""}'),
    ).toBeUndefined();
  });
});

describe("ageStage", () => {
  it("時刻を、あとから見たものにする", () => {
    expect(ageStage(stage, 500)).toEqual({ ...stage, playInMs: -2500, powerLeftMs: 2500 });
  });

  it("おうえんパワーが終わるときを過ぎたら、出ていないことにする", () => {
    expect(ageStage(stage, 3000).powerLeftMs).toBeNull();
  });

  it("始まるのを待っているあいだは、時刻がないまま", () => {
    const waiting: CheerStage = { ...stage, phase: "waiting", playInMs: null, powerLeftMs: null };
    expect(ageStage(waiting, 500)).toEqual(waiting);
  });
});

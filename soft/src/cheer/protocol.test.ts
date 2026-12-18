import { describe, expect, it } from "vite-plus/test";

import {
  ageStage,
  cleanName,
  parseBoard,
  parseLevel,
  parsePing,
  parsePong,
  parsePoints,
  parseStage,
  parseTally,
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
      { level: "rhythm", at: 1000 },
      { level: "rhythm", at: 1000 },
      { level: "swing", at: 1000 },
      { level: "rest", at: 1000 },
      null,
      undefined,
    ];
    expect(tallyCheers(reports, 1000)).toEqual({
      audience: 6,
      swinging: 3,
      inRhythm: 2,
      lights: "110000",
    });
  });

  it("長く届いていない人は、参加したまま振っていないとみなす", () => {
    const reports: CheerReport[] = [{ level: "rhythm", at: 0 }];
    expect(tallyCheers(reports, 10_000)).toEqual({
      audience: 1,
      swinging: 1,
      inRhythm: 1,
      lights: "1",
    });
    expect(tallyCheers(reports, 13_000)).toEqual({
      audience: 1,
      swinging: 0,
      inRhythm: 0,
      lights: "0",
    });
  });
});

describe("届いた内容を読む", () => {
  it("決めた形なら読める", () => {
    expect(parseLevel('{"level":"rhythm"}')).toBe("rhythm");
    expect(parseStage(JSON.stringify({ stage }))).toEqual(stage);
    expect(parseStage('{"stage":null}')).toBeNull();
    expect(parsePing('{"ping":12.5}')).toBe(12.5);
    expect(parsePong('{"pong":12.5}')).toBe(12.5);
    expect(parsePoints('{"level":"swing","points":12}')).toBe(12);
    const ranking = [{ name: "たろう", points: 12 }];
    expect(
      parseTally(JSON.stringify({ audience: 3, swinging: 2, inRhythm: 1, lights: "010", ranking })),
    ).toEqual({ audience: 3, swinging: 2, inRhythm: 1, lights: "010", ranking });
    const board = { top: ranking, place: 1, of: 3 };
    expect(parseBoard(JSON.stringify({ board }))).toEqual(board);
    expect(parseBoard(JSON.stringify({ board: { ...board, place: null } }))).toEqual({
      ...board,
      place: null,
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
      parseTally('{"audience":3,"swinging":0,"inRhythm":0,"lights":"00","ranking":[]}'),
    ).toBeUndefined();
  });

  it.each([
    "12",
    '{"ranking":[]}',
    '{"audience":0,"swinging":0,"inRhythm":0,"lights":""}',
    '{"audience":0,"swinging":0,"inRhythm":0,"lights":"","ranking":[{"name":"x","points":-1}]}',
    '{"audience":0,"swinging":0,"inRhythm":0,"lights":"","ranking":[{"name":"ながすぎる なまえです","points":1}]}',
  ])("ランキングが決めた形でなければ捨てる: %s", (message) => {
    expect(parseTally(message)).toBeUndefined();
  });

  it.each([{ place: 0 }, { place: 4 }, { of: -1 }, { top: [{ name: "たろう", points: 1.5 }] }])(
    "スマホに届いたランキングが決めた形でなければ捨てる: %o",
    (broken) => {
      const board = { top: [], place: 1, of: 3, ...broken };
      expect(parseBoard(JSON.stringify({ board }))).toBeUndefined();
    },
  );

  it.each(['{"points":-1}', '{"points":1.5}', '{"points":"3"}', '{"points":1000000}'])(
    "おうえんポイントが決めた形でなければ捨てる: %s",
    (message) => {
      expect(parsePoints(message)).toBeUndefined();
    },
  );

  it("文字列でないものと、人数が負のものも捨てる", () => {
    expect(parseLevel(new ArrayBuffer(4))).toBeUndefined();
    expect(parseTally('{"audience":-1,"swinging":0,"inRhythm":0,"lights":""}')).toBeUndefined();
  });
});

describe("cleanName", () => {
  it("前後の空白と制御文字を除く", () => {
    expect(cleanName("  たろう\n ")).toBe("たろう");
    expect(cleanName("た\u0000ろう")).toBe("たろう");
  });

  it("決めた文字数までにする。絵文字も 1 文字と数える", () => {
    expect(cleanName("あいうえおかきくけこ")).toBe("あいうえおかきく");
    expect(cleanName("🎉🎉🎉🎉🎉🎉🎉🎉🎉")).toBe("🎉".repeat(8));
  });

  it("文字列でなければ空にする", () => {
    expect(cleanName(null)).toBe("");
    expect(cleanName(3)).toBe("");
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

import { describe, expect, it } from "vite-plus/test";

import {
  ageStage,
  choosePart,
  chooseSeat,
  cleanName,
  parseBoard,
  parseLevel,
  parsePing,
  parsePong,
  parsePoints,
  parseSeating,
  parseStage,
  parseTally,
  readPart,
  readSeat,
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
    const reports: CheerReport[] = [
      { level: "rhythm", at: 1000, seat: 0, part: 3 },
      { level: "rhythm", at: 1000, seat: 1, part: 1 },
      { level: "swing", at: 1000, seat: 2, part: 2 },
      { level: "rest", at: 1000, seat: 3, part: 0 },
    ];
    expect(tallyCheers(reports, 1000)).toEqual({
      audience: 4,
      swinging: 3,
      inRhythm: 2,
      lights: "1100",
      parts: "3120",
    });
  });

  it("届いた順ではなく席番号の位置に並べ、誰もいない席は空席にする", () => {
    const reports: CheerReport[] = [
      { level: "rest", at: 1000, seat: 3, part: 2 },
      { level: "rhythm", at: 1000, seat: 1, part: 3 },
    ];
    expect(tallyCheers(reports, 1000)).toEqual({
      audience: 2,
      swinging: 1,
      inRhythm: 1,
      lights: "-1-0",
      parts: "-3-2",
    });
  });

  it("誰もいなければ空", () => {
    expect(tallyCheers([], 0)).toEqual({
      audience: 0,
      swinging: 0,
      inRhythm: 0,
      lights: "",
      parts: "",
    });
  });

  it("長く届いていない人は、参加したまま振っていないとみなす", () => {
    const reports: CheerReport[] = [{ level: "rhythm", at: 0, seat: 0, part: 0 }];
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

describe("chooseSeat", () => {
  it("初めての人には、空いている中でいちばん小さい席を渡す", () => {
    expect(chooseSeat([])).toBe(0);
    expect(chooseSeat([0, 1, 2])).toBe(3);
    expect(chooseSeat([2, 0, 3])).toBe(1);
  });

  it("つなぎ直した人は、前の席が空いていればそこに戻す", () => {
    expect(chooseSeat([0], 5)).toBe(5);
  });

  it("頼まれた席がもう使われていたら、空いている席を渡す", () => {
    expect(chooseSeat([0, 1], 1)).toBe(2);
  });

  it("おかしな席を頼まれたら、空いている席を渡す", () => {
    expect(chooseSeat([0], -1)).toBe(1);
    expect(chooseSeat([0], 1.5)).toBe(1);
    expect(chooseSeat([0], 1_000_000)).toBe(1);
  });
});

describe("readSeat", () => {
  it("席番号なら読める", () => {
    expect(readSeat("0")).toBe(0);
    expect(readSeat("12")).toBe(12);
  });

  it.each([null, undefined, "", "-1", "1.5", "01", "x", "1000000"])(
    "決めた形でなければ捨てる: %s",
    (value) => {
      expect(readSeat(value)).toBeUndefined();
    },
  );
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
    expect(parseSeating('{"part":2,"seat":5}')).toEqual({ part: 2, seat: 5 });
    expect(parsePoints('{"level":"swing","points":12}')).toBe(12);
    const ranking = [{ name: "たろう", points: 12 }];
    const tally = { audience: 3, swinging: 2, inRhythm: 1, lights: "010", parts: "203", ranking };
    expect(parseTally(JSON.stringify(tally))).toEqual(tally);
    const seated = { ...tally, audience: 2, lights: "-1-0", parts: "-3-2" };
    expect(parseTally(JSON.stringify(seated))).toEqual(seated);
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
    '{"part":9,"seat":0}',
    '{"part":2}',
    '{"part":2,"seat":-1}',
  ])("決めた形でなければ捨てる: %s", (message) => {
    expect(parseLevel(message)).toBeUndefined();
    expect(parseSeating(message)).toBeUndefined();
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
      parseTally(
        '{"audience":3,"swinging":0,"inRhythm":0,"lights":"00","parts":"000","ranking":[]}',
      ),
    ).toBeUndefined();
    expect(
      parseTally('{"audience":2,"swinging":0,"inRhythm":0,"lights":"00","parts":"0","ranking":[]}'),
    ).toBeUndefined();
    expect(
      parseTally('{"audience":1,"swinging":0,"inRhythm":0,"lights":"0","parts":"9","ranking":[]}'),
    ).toBeUndefined();
  });

  it.each([
    { audience: 3, lights: "-1-0", parts: "-3-2" },
    { audience: 1, lights: "-0", parts: "0-" },
    { audience: 1, lights: "-x", parts: "-0" },
    { audience: 1, lights: "-0", parts: "--0" },
  ])("空席の位置や人数が合わなければ捨てる: %o", (broken) => {
    const tally = { swinging: 0, inRhythm: 0, ranking: [], ...broken };
    expect(parseTally(JSON.stringify(tally))).toBeUndefined();
  });

  it.each([
    "12",
    '{"ranking":[]}',
    '{"audience":0,"swinging":0,"inRhythm":0,"lights":"","parts":""}',
    '{"audience":0,"swinging":0,"inRhythm":0,"lights":"","parts":"","ranking":[{"name":"x","points":-1}]}',
    '{"audience":0,"swinging":0,"inRhythm":0,"lights":"","parts":"","ranking":[{"name":"ながすぎる なまえです","points":1}]}',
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
    expect(
      parseTally('{"audience":-1,"swinging":0,"inRhythm":0,"lights":"","parts":""}'),
    ).toBeUndefined();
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

describe("超音波の音の区切り (beacon)", () => {
  const withBeacon: CheerStage = { ...stage, beacon: { nextInMs: 700, periodMs: 1040 } };

  it("あとから見ると、次の区切りまでの時間も減る", () => {
    expect(ageStage(withBeacon, 500).beacon).toEqual({ nextInMs: 200, periodMs: 1040 });
  });

  it("区切りのない進み具合には付けない", () => {
    expect(ageStage(stage, 500)).not.toHaveProperty("beacon");
  });

  it("届いた区切りを読む", () => {
    expect(parseStage(JSON.stringify({ stage: withBeacon }))).toEqual(withBeacon);
    expect(parseStage(JSON.stringify({ stage }))).toEqual(stage);
  });

  it("区切りが決めた形でなければ、進み具合ごと捨てる", () => {
    for (const beacon of [null, 1, { nextInMs: 1 }, { nextInMs: 1, periodMs: 0 }]) {
      expect(parseStage(JSON.stringify({ stage: { ...stage, beacon } }))).toBeUndefined();
    }
  });
});

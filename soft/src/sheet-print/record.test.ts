import { describe, expect, it } from "vite-plus/test";

import type { CheerTally } from "#/cheer/protocol";
import { CHEER_POWER, PARTS, type PartId } from "#/config";
import type { Phase } from "#/controller/phase";
import { toSong } from "#/autochart/build";
import { qrModules } from "#/cheer/qr";
import { STEPS_PER_BAR, createScore, toSteps, type Song } from "#/score/chart";
import { backdropOf } from "#/score/scenes";
import { SONGS } from "#/score/songs";
import { pageScenes } from "#/sheet-print/pages";
import { decodeRecord, encodeRecord, recordOf, replay } from "#/sheet-print/record";
import { Timeline, toTimeline } from "#/timeline/timeline";

const song = SONGS[0];
const phases = toTimeline<Phase>([
  { time: 2000, value: "countdown" },
  { time: 5000, value: "playing" },
  { time: 60_000, value: "finished" },
  { time: 62_000, value: "result" },
]);
const hitsOf = (...entries: [number, PartId][]) =>
  toTimeline(entries.map(([time, value]) => ({ time, value })));
const AT = 1_800_000_000_000;
const stateOf = (hits: Timeline<PartId>) => ({ hits, phases, cheers: new Timeline<CheerTally>() });
const record = (hits: Timeline<PartId>, played = song, now = 70_000) =>
  recordOf(stateOf(hits), played, now, AT);

// 用意してある曲を、じぶんの曲と同じ形 (8 小節ごとの区切り) に直したもの。
const mine: Song = toSong(
  {
    bpm: song.bpm,
    firstBarMs: song.firstBarMs,
    bars: Object.fromEntries(
      PARTS.map(({ id }) => [
        id,
        [...(toSteps(song.sections.flatMap(({ bars }) => bars[id])).match(/.{8}/g) ?? [])],
      ]),
    ) as Record<PartId, string[]>,
    tone: song.tone!,
  },
  { id: "my-0123abcd", title: "じぶんの きょく", artist: "", music: "", gain: 1 },
);

// 全部のノーツを、少しずつずらして叩く。
const playAll = (played: Song) =>
  hitsOf(
    ...createScore(played).entries.map(({ time, value }, index): [number, PartId] => [
      5000 + time + ((index * 37) % 81) - 40,
      value,
    ]),
  );
const points = ({ result }: ReturnType<typeof replay>) => [
  result.points,
  result.parts.map(({ points, maxCombo, counts }) => ({ points, maxCombo, counts })),
];

describe("recordOf", () => {
  it("演奏が始まる前は、記録がない", () => {
    expect(record(hitsOf(), song, 4000)).toBeUndefined();
  });

  it("演奏中の打鍵だけを、演奏の頭からの時刻で入れる", () => {
    const hits = hitsOf(
      [1000, "taiko"],
      [5100.4, "taiko"],
      [5300, "triangle"],
      [61_000, "handbell"],
    );
    const { hits: played } = replay(record(hits)!);
    expect(played.entries).toEqual([
      { time: 100, value: "taiko" },
      { time: 300, value: "triangle" },
    ]);
  });
});

describe("replay", () => {
  it("譜面に当て直して、打鍵と同じ時刻に判定を出す", () => {
    const { time, value: part } = createScore(song).entries[0];
    const hits = hitsOf([5000 + time, part]);
    const { judges, result, at } = replay(record(hits)!);
    expect(judges.entries[0]).toEqual({
      time: Math.round(time),
      value: { part, grade: "perfect" },
    });
    expect(at).toBe(AT);
    // 叩かなかったノーツは Pass になり、全部のノーツに判定がつく。
    expect(judges.entries).toHaveLength(createScore(song).entries.length);
    expect(result.parts.find((tally) => tally.part.id === part)!.counts.perfect).toBe(1);
  });

  it("おうえんパワーが出ていたあいだの打鍵は、点数が増える", () => {
    const { time, value: part } = createScore(song).entries[0];
    const index = PARTS.findIndex(({ id }) => id === part);
    const hit = { song, hits: [{ time: Math.round(time), part: index }], ranking: [], at: AT };
    const plain = replay({ ...hit, powers: [] }).result.points;
    const powered = replay({ ...hit, powers: [0, Math.round(time) + 1] }).result.points;
    expect(plain).toBeGreaterThan(0);
    expect(powered).toBe(plain * CHEER_POWER.rate);
  });
});

describe("encodeRecord", () => {
  it("QR に大文字のまま入る字だけにして、演奏に戻せる", () => {
    const [first, second] = createScore(song).entries.filter(({ value }) => value === "taiko");
    const packed = recordOf(
      {
        // ノーツの近くの打鍵、同じノーツへの 2 度打ち、ノーツから遠い打鍵、同じ時刻の別パート。
        hits: hitsOf(
          [5000 + first.time - 40, "taiko"],
          [5000 + first.time + 12, "taiko"],
          [5000 + second.time + 3, "taiko"],
          [5000 + second.time + 3, "handbell"],
          [59_000, "triangle"],
        ),
        phases,
        cheers: toTimeline<CheerTally>([
          { time: 6000, value: { count: 0, ranking: [{ name: "たろう", points: 12 }] } },
        ] as never),
      },
      song,
      70_000,
      AT,
    )!;
    const withPowers = { ...packed, powers: [1000, 9000] };
    const text = encodeRecord(withPowers);
    expect(text).toMatch(/^[0-9A-Z$*+:-]+$/);
    const played = decodeRecord(text);
    const exact = replay(withPowers);
    expect(played.song).toBe(song);
    expect(played.hits.entries).toHaveLength(5);
    expect(points(played)).toEqual(points(exact));
    expect(played.result.ranking).toEqual([{ name: "たろう", points: 12 }]);
    // 記録にした時刻は、日付だけが残る。
    expect(new Date(played.at).toDateString()).toBe(new Date(AT).toDateString());
  });

  it("叩いた時刻を丸めても、判定の数と点数と最大コンボは変わらない", () => {
    for (const played of [song, mine]) {
      // おうえんパワーの境目を、ノーツの時刻に重ねる。
      const edges = createScore(played).entries.filter((_, index) => index % 50 === 10);
      const exact = {
        ...record(playAll(played), played, Infinity)!,
        powers: edges.slice(0, 4).map(({ time }) => Math.round(time)),
      };
      const back = decodeRecord(encodeRecord(exact));
      expect(points(back)).toEqual(points(replay(exact)));
      expect(back.judges.entries.map(({ value }) => value.grade).sort()).toEqual(
        replay(exact)
          .judges.entries.map(({ value }) => value.grade)
          .sort(),
      );
    }
  });

  it("じぶんの曲は、譜面と、ページに敷く場面の波ごと戻せる", () => {
    const back = decodeRecord(encodeRecord(record(hitsOf([5400, "taiko"]), mine)!)).song;
    expect(back).toMatchObject({
      title: mine.title,
      bpm: mine.bpm,
      firstBarMs: mine.firstBarMs,
      sections: mine.sections,
    });
    const bars = mine.sections.reduce((sum, section) => sum + section.bars.taiko.length, 0);
    const scenes = backdropOf(mine).scenes;
    for (const index of pageScenes(backdropOf(mine), bars)) {
      const until = (scenes[index + 1]?.fromBar ?? bars) * STEPS_PER_BAR;
      const from = scenes[index].fromBar * STEPS_PER_BAR;
      expect(back.tone!.wave.slice(from, until)).toBe(mine.tone!.wave.slice(from, until));
      expect(backdropOf(back).scenes[index].seed).toBe(scenes[index].seed);
    }
  });

  it("全部のノーツを叩いた記録が、QR に楽に入る長さになる", () => {
    const notes = createScore(song).entries.length;
    expect(encodeRecord(record(playAll(song), song, Infinity)!).length).toBeLessThan(notes / 2);
    // じぶんの曲は譜面ごと入れても、QR のいちばん大きい版 (177 マス) の半分ほどのマスで済む。
    const text = encodeRecord(record(playAll(mine), mine, Infinity)!);
    const url = `HTTPS://EXAMPLE.COM/SHEET/${text}`;
    expect(qrModules(url, "L").size).toBeLessThan(100);
  });

  it("記録でない文字列は読まない", () => {
    expect(() => decodeRecord("こんにちは")).toThrow();
    expect(() => decodeRecord("AAAA")).toThrow();
    const text = encodeRecord(record(playAll(song), song, Infinity)!);
    expect(() => decodeRecord(text.slice(0, 20))).toThrow();
  });
});

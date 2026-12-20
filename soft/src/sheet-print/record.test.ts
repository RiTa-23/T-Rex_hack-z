import { describe, expect, it } from "vite-plus/test";

import type { CheerTally } from "#/cheer/protocol";
import { CHEER_POWER, PARTS, type PartId } from "#/config";
import type { Phase } from "#/controller/phase";
import { createScore, type Song } from "#/score/chart";
import { SONGS } from "#/score/songs";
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

  it("用意してある曲は id だけ、ほかの曲は譜面ごと入れる", () => {
    const mine: Song = { ...song, id: "my-0123abcd", title: "じぶんの" };
    expect(record(hitsOf())!.song).toBe(song.id);
    expect(replay(record(hitsOf(), mine)!).song).toMatchObject({
      id: mine.id,
      title: mine.title,
      bpm: mine.bpm,
      firstBarMs: mine.firstBarMs,
      sections: mine.sections,
    });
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
    const hit = {
      song: song.id,
      hits: [Math.round(time) * PARTS.length + index],
      ranking: [],
      at: AT,
    };
    const plain = replay({ ...hit, powers: [] }).result.points;
    const powered = replay({ ...hit, powers: [0, Math.round(time) + 1] }).result.points;
    expect(plain).toBeGreaterThan(0);
    expect(powered).toBe(plain * CHEER_POWER.rate);
  });
});

describe("encodeRecord", () => {
  it("URL に書ける字だけにして、元に戻せる", async () => {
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
    expect(packed.hits).toHaveLength(5);
    const withPowers = { ...packed, powers: [1000, 9000] };
    const text = await encodeRecord(withPowers);
    expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(await decodeRecord(text)).toEqual(withPowers);
  });

  it("じぶんの曲も、譜面ごと元に戻せる", async () => {
    const mine: Song = { ...song, id: "my-0123abcd", title: "じぶんの" };
    const packed = record(hitsOf([5400, "taiko"]), mine)!;
    expect(await decodeRecord(await encodeRecord(packed))).toEqual(packed);
  });

  it("全部のノーツを叩いた記録が、QR に楽に入る長さになる", async () => {
    const hits = hitsOf(
      ...createScore(song).entries.map(({ time, value }, index): [number, PartId] => [
        5000 + time + ((index * 37) % 81) - 40,
        value,
      ]),
    );
    const text = await encodeRecord(record(hits, song, Infinity)!);
    expect(text.length).toBeLessThan(createScore(song).entries.length * 1.5);
  });

  it("記録でない文字列は読まない", async () => {
    await expect(decodeRecord("こんにちは")).rejects.toThrow();
    await expect(decodeRecord("AAAA")).rejects.toThrow();
    const text = await encodeRecord(record(hitsOf([5400, "taiko"]))!);
    await expect(decodeRecord(text.slice(0, 20))).rejects.toThrow();
  });
});

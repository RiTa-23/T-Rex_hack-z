import { describe, expect, it } from "vite-plus/test";

import type { PartId } from "#/config";
import type { Phase } from "#/controller/phase";
import { createScore, type Song } from "#/score/chart";
import { SONGS } from "#/score/songs";
import { decodeRecord, encodeRecord, recordOf, replay } from "#/sheet-print/record";
import { toTimeline } from "#/timeline/timeline";

const song = SONGS[0];
const phases = toTimeline<Phase>([
  { time: 2000, value: "countdown" },
  { time: 5000, value: "playing" },
  { time: 60_000, value: "finished" },
  { time: 62_000, value: "result" },
]);
const hitsOf = (...entries: [number, PartId][]) =>
  toTimeline(entries.map(([time, value]) => ({ time, value })));

describe("recordOf", () => {
  it("演奏が始まる前は、記録がない", () => {
    expect(recordOf({ hits: hitsOf(), phases }, song, 4000)).toBeUndefined();
  });

  it("演奏中の打鍵だけを、演奏の頭からの時刻で入れる", () => {
    const hits = hitsOf(
      [1000, "taiko"],
      [5100.4, "taiko"],
      [5300, "triangle"],
      [61_000, "handbell"],
    );
    const { hits: played } = replay(recordOf({ hits, phases }, song, 70_000)!);
    expect(played.entries).toEqual([
      { time: 100, value: "taiko" },
      { time: 300, value: "triangle" },
    ]);
  });

  it("用意してある曲は id だけ、ほかの曲は譜面ごと入れる", () => {
    const mine: Song = { ...song, id: "my-0123abcd", title: "じぶんの" };
    expect(recordOf({ hits: hitsOf(), phases }, song, 70_000)!.song).toBe(song.id);
    const record = recordOf({ hits: hitsOf(), phases }, mine, 70_000)!;
    expect(replay(record).song).toMatchObject({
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
    const { judges } = replay(recordOf({ hits, phases }, song, 70_000)!);
    expect(judges.entries).toEqual([{ time: Math.round(time), value: { part, grade: "perfect" } }]);
  });
});

describe("encodeRecord", () => {
  it("URL に書ける字だけにして、元に戻せる", async () => {
    const record = { song: song.id, hits: [400, 1203, 2, 0, 99_999] };
    const text = await encodeRecord(record);
    expect(text).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(await decodeRecord(text)).toEqual(record);
  });

  it("記録でない文字列は読まない", async () => {
    await expect(decodeRecord("こんにちは")).rejects.toThrow();
    await expect(decodeRecord(await encodeRecord({ hits: [1] } as never))).rejects.toThrow();
  });
});

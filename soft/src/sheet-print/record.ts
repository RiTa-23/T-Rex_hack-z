import { toSong } from "#/autochart/build";
import { cheerPowers, type CheerPower } from "#/cheer/gauge";
import type { CheerRank, CheerTally } from "#/cheer/protocol";
import { JUDGE_WINDOW_MS, PARTS, type PartId } from "#/config";
import { gradeOf, nearestNote, type HitGrade, type Judge } from "#/controller/judge";
import { latestPhaseOf, type Phase } from "#/controller/phase";
import { summarize, type ResultSummary } from "#/controller/result";
import { MY_SONG_ARTIST, STEPS_PER_BAR, createScore, toSteps, type Song } from "#/score/chart";
import { backdropOf } from "#/score/scenes";
import { SONGS } from "#/score/songs";
import { createReader, createWriter, fromLetters, toLetters, type Coder } from "#/sheet-print/pack";
import { pageScenes } from "#/sheet-print/pages";
import { Timeline, toTimeline, type IReadonlyTimeline } from "#/timeline/timeline";

// 演奏の記録。印刷する画面 (/sheet) の URL に入れて運ぶ。
// 入れるのは曲と打鍵と、会場の応援のうち点数に関わるぶんだけ。

/** 打鍵 1 つ。time は演奏の頭からのミリ秒 (整数)、part は PARTS の番号。 */
type Hit = { time: number; part: number };

export type SheetRecord = {
  song: Song;
  /** 打鍵を時刻の順に。 */
  hits: Hit[];
  /** 出たおうえんパワー。始まりと終わりを、演奏の頭からのミリ秒で順に並べる。 */
  powers: number[];
  /** 会場の応援のランキング。 */
  ranking: CheerRank[];
  /** 記録にした時刻 (Date.now())。 */
  at: number;
};

type PlayedState = {
  hits: IReadonlyTimeline<PartId>;
  phases: IReadonlyTimeline<Phase>;
  cheers: IReadonlyTimeline<CheerTally>;
};

// now の時点までの演奏を記録にする。入れるのは、演奏が始まってから終わるまでの打鍵。
// まだ演奏が始まっていなければ undefined。at は記録にした時刻 (Date.now())。
export function recordOf(
  { hits, phases, cheers }: PlayedState,
  song: Song,
  now: number,
  at: number,
): SheetRecord | undefined {
  const playing = latestPhaseOf(phases, "playing", now);
  if (!playing) return;
  const finished = phases.entries.find(
    (entry) => entry.value === "finished" && entry.time >= playing.time,
  );
  return {
    song,
    hits: hits.between(playing.time, Math.min(now, finished?.time ?? Infinity)).map((hit) => ({
      time: Math.round(hit.time - playing.time),
      part: PARTS.findIndex(({ id }) => id === hit.value),
    })),
    powers: cheerPowers({ now, phases, cheers }).flatMap(({ from, until }) => [
      Math.round(from - playing.time),
      Math.round(until - playing.time),
    ]),
    ranking: cheers.entries.at(-1)?.value.ranking ?? [],
    at,
  };
}

/** 記録から起こした演奏。time はどれも、演奏の頭からのミリ秒。at は記録にした時刻 (Date.now())。 */
export type Replay = {
  song: Song;
  hits: IReadonlyTimeline<PartId>;
  judges: IReadonlyTimeline<Judge>;
  result: ResultSummary;
  at: number;
};

export function replay(record: SheetRecord): Replay {
  return replayOf({ ...record, strokes: judge(record.song, record.hits) });
}

/** 判定のついた打鍵。note は取ったノーツ (そのパートの何番目か)。空打ちには note も grade もない。 */
type Stroke = Hit & { note?: number; grade?: HitGrade };

/** パートごとの点数と最大コンボ。PARTS の順。 */
type Tally = { points: number; maxCombo: number };

// tallies があれば、点数と最大コンボは数え直さずにそれを使う。
type Played = Omit<SheetRecord, "hits"> & { strokes: Stroke[]; tallies?: Tally[] };

// 打鍵を順に譜面に当てて、判定をつける。演奏中と同じ決め方 (controller/judge.ts)。
function judge(song: Song, hits: Hit[]): Stroke[] {
  const score = createScore(song);
  const notes = toTimeline(score.entries);
  const places = new Map(
    PARTS.flatMap(({ id }) =>
      score.entries
        .filter((note) => note.value === id)
        .map((note, index): [typeof note, number] => [note, index]),
    ),
  );
  return [...hits]
    .sort((a, b) => a.time - b.time)
    .map((hit) => {
      const note = nearestNote(notes, PARTS[hit.part].id, hit.time);
      if (!note) return hit;
      notes.remove(note);
      return { ...hit, note: places.get(note), grade: gradeOf(Math.abs(note.time - hit.time)) };
    });
}

function replayOf({ song, strokes, powers, ranking, at, tallies }: Played): Replay {
  const score = createScore(song);
  const hits = toTimeline(strokes.map(({ time, part }) => ({ time, value: PARTS[part].id })));
  const judges = new Timeline<Judge>();
  for (const { time, part, grade } of strokes) {
    if (grade) judges.add({ time, value: { part: PARTS[part].id, grade } });
  }
  // 叩かれなかったノーツは、演奏中と同じく Pass にする。
  const taken = new Set(strokes.map(({ part, note }) => `${part}:${note}`));
  for (const [part, { id }] of PARTS.entries()) {
    const notes = score.entries.filter((note) => note.value === id);
    for (const [index, note] of notes.entries()) {
      if (taken.has(`${part}:${index}`)) continue;
      judges.add({ time: note.time + JUDGE_WINDOW_MS.miss, value: { part: id, grade: "pass" } });
    }
  }
  const pairs: CheerPower[] = [];
  for (let index = 0; index + 1 < powers.length; index += 2) {
    pairs.push({ from: powers[index], until: powers[index + 1] });
  }
  const counted = summarize({ now: Infinity, judges, score }, pairs, ranking);
  if (!tallies) return { song, hits, judges, result: counted, at };
  const result = {
    ...counted,
    points: tallies.reduce((sum, { points }) => sum + points, 0),
    parts: counted.parts.map((part, index) => ({ ...part, ...tallies[index] })),
  };
  return { song, hits, judges, result, at };
}

// URL に入れる記録は、QR のマスを減らすために、できるだけ短くする (書き方は pack.ts)。
// 打鍵は、ノーツごとに判定と、早いか遅いかだけを書く。叩いた時刻は、判定ごとに決めたずれ (OFFSETS) で戻す。
// 戻した時刻から数え直すと点数が変わることがあるので、点数と最大コンボは数字で書く。おうえんパワーは、点数にしか使わないので書かない。
// 空打ちは、EMPTY_MS ごとに 1 つまでにする。記録にした時刻は、日付だけを書く。

const GRADES: HitGrade[] = ["perfect", "good", "miss"];
/** 戻すときの、ノーツからのずれ (ミリ秒)。GRADES の順。早ければ負にする。 */
const OFFSETS = [0, 76, 160];
const EMPTY_MS = 50;
const DAY_MS = 86_400_000;
const FIRST_DAY = Date.UTC(2026, 0, 1) / DAY_MS;
const END = 0xa5;
const MAX_BARS = 4000;
const MAX_EMPTIES = 20_000;
const MAX_LIST = 1000;

/** 記録を、URL のパスに書ける文字列にする。 */
export function encodeRecord(record: SheetRecord): string {
  const played = { ...record, strokes: judge(record.song, record.hits) };
  const writer = createWriter();
  transcode(writer, { ...played, tallies: replayOf(played).result.parts });
  return toLetters(writer.finish());
}

/** encodeRecord の逆。演奏に起こして返す。読めない文字列なら例外を投げる。 */
export function decodeRecord(text: string): Replay {
  return replayOf(transcode(createReader(fromLetters(text))));
}

// 記録を io で書く、または読む。書くときは from を渡す。返すのは、読むほうが受け取る記録。
function transcode(io: Coder, from?: Played): Played {
  const song = transcodeSong(io, from?.song);
  const at = atOf(io.count("day", from && dayOf(from.at)));

  const rankCount = io.count("ranks", from?.ranking.length);
  if (rankCount > MAX_LIST) throw new Error("演奏の記録ではない");
  const ranking: CheerRank[] = [];
  for (let left = rankCount; left > 0; left--) {
    const rank = from?.ranking[ranking.length];
    const points = io.count("points", rank && Math.max(0, Math.round(rank.points)));
    ranking.push({ name: io.text("name", rank?.name), points });
  }
  // 点数は 0.5 きざみ (Good は Perfect の半分)。
  const tallies = PARTS.map((_, part) => {
    const tally = from?.tallies?.[part];
    return {
      points: io.count("tally", tally && Math.round(tally.points * 2)) / 2,
      maxCombo: io.count("combo", tally?.maxCombo),
    };
  });

  const taken =
    from && new Map(from.strokes.map((stroke) => [`${stroke.part}:${stroke.note}`, stroke]));
  const strokes: Stroke[] = [];
  for (const [part, notes] of notesOf(song).entries()) {
    // last は、ひとつ前のノーツの判定。上手い人は Perfect が続くので、出やすさを前の判定ごとに覚える。
    let last = 0;
    for (const [note, at] of notes.entries()) {
      const stroke = taken?.get(`${part}:${note}`);
      const ctx = `${part}${last}`;
      last = 0;
      if (!io.bit(`hit${ctx}`, from && stroke !== undefined)) continue;
      const rank = io.bit(`perfect${ctx}`, stroke && stroke.grade === "perfect")
        ? 0
        : io.bit(`good${ctx}`, stroke && stroke.grade === "good")
          ? 1
          : 2;
      last = rank + 1;
      const early = rank > 0 && io.bit(`early${rank}`, stroke && stroke.time < at);
      const time = Math.round(at) + (early ? -OFFSETS[rank] : OFFSETS[rank]);
      strokes.push({ time, part, note, grade: GRADES[rank] });
    }

    const empties = from && [
      ...new Set(
        from.strokes
          .filter((stroke) => stroke.part === part && stroke.note === undefined)
          .map(({ time }) => Math.floor(time / EMPTY_MS)),
      ),
    ];
    const total = io.count("empties", empties?.length);
    if (total > MAX_EMPTIES) throw new Error("演奏の記録ではない");
    for (let index = 0, slot = -1; index < total; index++) {
      slot += 1 + io.count("empty", empties && empties[index] - slot - 1);
      strokes.push({ time: (slot + 0.5) * EMPTY_MS, part });
    }
  }
  if (io.tree("end", 8, from && END) !== END) throw new Error("演奏の記録ではない");
  return {
    song,
    strokes: strokes.sort((a, b) => a.time - b.time),
    powers: [],
    ranking,
    at,
    tallies,
  };
}

// 用意してある曲は、何番目の曲かだけ。じぶんの曲は、開く端末に曲がないので、譜面と背景の波の調子ごと。
function transcodeSong(io: Coder, from?: Song): Song {
  const index = from && SONGS.findIndex(({ id }) => id === from.id);
  if (io.bit("known", index === undefined ? undefined : index >= 0)) {
    const known = SONGS[io.count("song", index)];
    if (!known) throw new Error("演奏の記録ではない");
    return known;
  }
  const title = io.text("title", from?.title);
  const bpm = io.count("bpm", from && Math.round(from.bpm * 100)) / 100;
  const firstBarMs = io.offset("firstBar", from && Math.round(from.firstBarMs));
  const lines =
    from && PARTS.map(({ id }) => toSteps(from.sections.flatMap(({ bars }) => bars[id])));
  const barCount = io.count("bars", lines && lines[0].length / STEPS_PER_BAR);
  if (bpm < 1 || barCount > MAX_BARS) throw new Error("演奏の記録ではない");
  const steps = barCount * STEPS_PER_BAR;

  const marks = PARTS.map((_, part) =>
    Array.from({ length: steps }, (_, at) =>
      io.bit(`bar${part}:${at % (STEPS_PER_BAR / 2)}`, lines && lines[part][at] === "x"),
    ),
  );
  const bars = Object.fromEntries(
    PARTS.map(({ id }, part) => [
      id,
      Array.from({ length: barCount }, (_, bar) =>
        marks[part]
          .slice(bar * STEPS_PER_BAR, (bar + 1) * STEPS_PER_BAR)
          .map((on) => (on ? "x" : "."))
          .join(""),
      ),
    ]),
  ) as Record<PartId, string[]>;
  const meta = { id: from?.id ?? "", title, artist: MY_SONG_ARTIST, music: "", gain: 1 };

  // 背景の波の調子は、印刷するページに敷く場面のぶんだけ、そのまま書く。
  // ほかの場面は、音の大きさの合計だけを書く (波の高さを、曲でいちばん音の大きい場面とくらべて決めるのに要る)。
  const given = from?.tone?.wave ?? "";
  let wave = "";
  if (io.bit("tone", from && given.length === steps)) {
    const backdrop = backdropOf(toSong({ bpm, firstBarMs, bars, tone: { wave } }, meta));
    const shown = new Set(pageScenes(backdrop, barCount));
    let last = 0;
    const level = (ctx: string, value?: number) => {
      const read = io.tree(ctx, 6, value);
      if (read > 35) throw new Error("演奏の記録ではない");
      return read;
    };
    for (const index of backdrop.scenes.keys()) {
      const until = (backdrop.scenes[index + 1]?.fromBar ?? barCount) * STEPS_PER_BAR;
      const levels =
        from && Array.from(given.slice(wave.length, until), (mark) => parseInt(mark, 36));
      if (!shown.has(index)) {
        // 合計が同じになるように 2 つの値で埋めるので、平均は元と変わらない。
        const length = until - wave.length;
        const total = io.count(
          "flat",
          levels?.reduce((sum, value) => sum + value, 0),
        );
        if (total > 35 * length) throw new Error("演奏の記録ではない");
        const base = Math.floor(total / length);
        const more = total - base * length;
        wave += (base + 1).toString(36).repeat(more) + base.toString(36).repeat(length - more);
        continue;
      }
      for (let at = 0; wave.length < until; at++) {
        last = level(`wave${last >> 3}`, levels?.[at]);
        wave += last.toString(36);
      }
    }
  }
  return toSong({ bpm, firstBarMs, bars, tone: { wave } }, meta);
}

// パートごとの、ノーツの時刻。
function notesOf(song: Song): number[][] {
  const notes = createScore(song).entries;
  return PARTS.map(({ id }) => notes.filter((note) => note.value === id).map(({ time }) => time));
}

// 日付は、記録にした端末の暦で、2026 年 1 月 1 日から何日目か。戻すときは、その日の昼にする。
function dayOf(at: number): number {
  const date = new Date(at);
  const day = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS;
  return Math.max(0, day - FIRST_DAY);
}

function atOf(day: number): number {
  const date = new Date((day + FIRST_DAY) * DAY_MS);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 12).getTime();
}

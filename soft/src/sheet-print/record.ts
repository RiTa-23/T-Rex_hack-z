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

type Played = Omit<SheetRecord, "hits"> & { strokes: Stroke[] };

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

function replayOf({ song, strokes, powers, ranking, at }: Played): Replay {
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
  const result = summarize({ now: Infinity, judges, score }, pairs, ranking);
  return { song, hits, judges, result, at };
}

// URL に入れる記録は、QR のマスを減らすために、できるだけ短くする (書き方は pack.ts)。
// 打鍵は、ノーツごとに判定と、早いか遅いかだけを書く。叩いた時刻は、その判定になる幅の真ん中に戻す。
// 幅の中に点数の変わる境目があれば、どちら側かも書く (place)。
// それでも点数が変わるときは、叩いた時刻をミリ秒で書く (precise)。
// 空打ちは、EMPTY_MS ごとに 1 つまでにする。記録にした時刻は、日付だけを書く。

/** 判定ごとの、ノーツからのずれの幅 (from 以上 to 以下) と、戻すときのずれ (at)。ノーツの時刻を丸めるぶん、幅は 1 ずつ広い。 */
const BANDS = [
  { from: -JUDGE_WINDOW_MS.perfect - 1, to: JUDGE_WINDOW_MS.perfect + 1, at: 0 },
  { from: JUDGE_WINDOW_MS.perfect, to: JUDGE_WINDOW_MS.good + 1, at: 76 },
  { from: JUDGE_WINDOW_MS.good, to: JUDGE_WINDOW_MS.miss + 1, at: 160 },
];
const GRADES: HitGrade[] = ["perfect", "good", "miss"];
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
  const points = pointsOf(replayOf(played));
  const rough = createWriter();
  if (pointsOf(replayOf(transcode(rough, played, false))) === points) {
    return toLetters(rough.finish());
  }
  const precise = createWriter();
  transcode(precise, played, true);
  return toLetters(precise.finish());
}

/** encodeRecord の逆。演奏に起こして返す。読めない文字列なら例外を投げる。 */
export function decodeRecord(text: string): Replay {
  return replayOf(transcode(createReader(fromLetters(text))));
}

function pointsOf({ result }: Replay): string {
  return JSON.stringify(result.parts.map(({ points, maxCombo }) => [points, maxCombo]));
}

// 記録を io で書く、または読む。書くときは from を渡す。返すのは、読むほうが受け取る記録。
function transcode(io: Coder, from?: Played, wantPrecise?: boolean): Played {
  const precise = io.bit("precise", from && wantPrecise);
  const song = transcodeSong(io, from?.song);
  const at = atOf(io.count("day", from && dayOf(from.at)));

  const powers: number[] = [];
  const powerCount = io.count("powers", from?.powers.length);
  const rankCount = io.count("ranks", from?.ranking.length);
  if (powerCount > MAX_LIST || rankCount > MAX_LIST) throw new Error("演奏の記録ではない");
  for (let left = powerCount, last = 0; left > 0; left--) {
    powers.push((last += io.count("power", from && from.powers[powers.length] - last)));
  }
  const ranking: CheerRank[] = [];
  for (let left = rankCount; left > 0; left--) {
    const rank = from?.ranking[ranking.length];
    const points = io.count("points", rank && Math.max(0, Math.round(rank.points)));
    ranking.push({ name: io.text("name", rank?.name), points });
  }

  const taken =
    from && new Map(from.strokes.map((stroke) => [`${stroke.part}:${stroke.note}`, stroke]));
  const strokes: Stroke[] = [];
  for (const [part, notes] of notesOf(song).entries()) {
    // last は、ひとつ前のノーツの判定。上手い人は Perfect が続くので、出やすさを前の判定ごとに覚える。
    let last = 0;
    const drafts: Draft[] = [];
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
      const anchor = Math.round(at);
      const draft: Draft = { note, rank, anchor, early: false, actual: stroke?.time, time: 0 };
      if (precise) draft.time = anchor + io.offset(`offset${rank}`, stroke && stroke.time - anchor);
      else draft.early = rank > 0 && io.bit(`early${rank}`, stroke && stroke.time < anchor);
      drafts.push(draft);
    }
    if (!precise) place(io, drafts, notes, powers);
    for (const { time, note, rank } of drafts) {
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
  return { song, strokes: strokes.sort((a, b) => a.time - b.time), powers, ranking, at };
}

/** 書いている途中の打鍵。anchor はノーツの時刻 (丸めたもの)、actual はじっさいに叩いた時刻 (書くときだけ)、time は戻す時刻。 */
type Draft = {
  note: number;
  rank: number;
  anchor: number;
  early: boolean;
  actual: number | undefined;
  time: number;
};

// 1 パートぶんの打鍵の、戻す時刻を決める。notes はそのパートのノーツの時刻。
// 判定の幅の中に、点数の変わる境目があれば、どちら側かを書く。境目は、おうえんパワーの始まりと終わりと、
// 叩かれなかったノーツが Pass になる時刻 (コンボが切れるのが、その打鍵の前か後かが変わる)。
// ひとつ前の打鍵と幅が重なるときは、どちらが先かも書く。
function place(io: Coder, drafts: Draft[], notes: number[], powers: number[]) {
  const taken = new Set(drafts.map(({ note }) => note));
  const passes = notes
    .filter((_, note) => !taken.has(note))
    .map((at) => Math.floor(at + JUDGE_WINDOW_MS.miss) + 1);
  const edges = [...powers, ...passes].sort((a, b) => a - b);
  let before: { to: number; time: number; actual: number | undefined } | undefined;
  for (const draft of drafts) {
    const { rank, anchor, early, actual } = draft;
    const band = BANDS[rank];
    let from = anchor + (early ? -band.to : band.from);
    let to = anchor + (early ? -band.from : band.to);
    for (const edge of edges) {
      if (edge <= from || to < edge) continue;
      if (io.bit(`edge${rank}`, actual === undefined ? undefined : actual >= edge)) from = edge;
      else to = edge - 1;
    }
    let time = Math.min(to, Math.max(from, anchor + (early ? -band.at : band.at)));
    if (before && from <= before.to) {
      const later = actual === undefined ? undefined : actual >= (before.actual ?? 0);
      if (io.bit("later", later)) time = Math.min(to, Math.max(time, before.time + 1));
      else time = Math.max(from, Math.min(time, before.time - 1));
    }
    before = { to, time, actual };
    draft.time = time;
  }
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
  // ほかの場面は、音の大きさの平均だけを書く (波の高さを、曲でいちばん音の大きい場面とくらべて決めるのに要る)。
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
    for (const [index, { fromBar }] of backdrop.scenes.entries()) {
      const until = (backdrop.scenes[index + 1]?.fromBar ?? barCount) * STEPS_PER_BAR;
      const levels =
        from && Array.from(given.slice(wave.length, until), (mark) => parseInt(mark, 36));
      if (!shown.has(index)) {
        const mean =
          levels && Math.round(levels.reduce((sum, value) => sum + value, 0) / levels.length);
        wave += level("flat", mean)
          .toString(36)
          .repeat(until - fromBar * STEPS_PER_BAR);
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

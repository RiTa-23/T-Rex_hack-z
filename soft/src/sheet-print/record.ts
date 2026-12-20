import { cheerPowers, type CheerPower } from "#/cheer/gauge";
import type { CheerRank, CheerTally } from "#/cheer/protocol";
import { PARTS, type PartId } from "#/config";
import { judgeHit, judgePassed, type Judge } from "#/controller/judge";
import { latestPhaseOf, type Phase } from "#/controller/phase";
import { summarize, type ResultSummary } from "#/controller/result";
import { MY_SONG_ARTIST, createScore, type Section, type Song, type Tone } from "#/score/chart";
import { SONGS } from "#/score/songs";
import { Timeline, toTimeline, type IReadonlyTimeline } from "#/timeline/timeline";

// 演奏の記録。印刷する画面 (/sheet) の URL の # のあとに入れて運ぶ。
// 入れるのは曲と打鍵と、会場の応援のうち点数に関わるぶんだけ。判定は、同じ譜面に打鍵を順に当て直せば同じものが出るので入れない。

/** じぶんの曲は、開く端末に曲がないので、譜面ごと入れる。 */
type EmbeddedSong = Pick<Song, "id" | "title" | "bpm" | "firstBarMs"> & {
  sections: Section[];
  tone?: Tone;
};

export type SheetRecord = {
  /** 用意してある曲は id だけ。 */
  song: string | EmbeddedSong;
  /** 打鍵を時刻の順に。1 つの数が 1 打で、前の打鍵 (最初は演奏の頭) からのミリ秒 × パートの数 + パートの番号。 */
  hits: number[];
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
  let last = 0;
  const packed = hits
    .between(playing.time, Math.min(now, finished?.time ?? Infinity))
    .map((hit) => {
      const since = Math.round(hit.time - playing.time);
      const value = (since - last) * PARTS.length + PARTS.findIndex(({ id }) => id === hit.value);
      last = since;
      return value;
    });
  const { id, title, bpm, firstBarMs, sections, tone } = song;
  return {
    song: SONGS.some((known) => known.id === id)
      ? id
      : { id, title, bpm, firstBarMs, sections, tone },
    hits: packed,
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
  const song = songOf(record.song);
  const score = createScore(song);
  const notes = toTimeline(score.entries);
  const hits = new Timeline<PartId>();
  const judges = new Timeline<Judge>();
  let time = 0;
  for (const value of record.hits) {
    const part = PARTS[value % PARTS.length].id;
    time += Math.floor(value / PARTS.length);
    hits.add({ time, value: part });
    judgeHit({ notes, judges }, part, time);
  }
  // 叩かれなかったノーツは、演奏中と同じく Pass にする。
  judgePassed({ notes, judges }, Infinity);
  const powers: CheerPower[] = [];
  for (let index = 0; index + 1 < record.powers.length; index += 2) {
    powers.push({ from: record.powers[index], until: record.powers[index + 1] });
  }
  const result = summarize({ now: Infinity, judges, score }, powers, record.ranking);
  return { song, hits, judges, result, at: record.at };
}

function songOf(song: SheetRecord["song"]): Song {
  if (typeof song !== "string") return { ...song, artist: MY_SONG_ARTIST, music: "", gain: 1 };
  const known = SONGS.find(({ id }) => id === song);
  if (!known) throw new Error(`知らない曲: ${song}`);
  return known;
}

/** 記録を、URL に書ける文字列にする。JSON を縮めて、URL 用の Base64 にする。 */
export async function encodeRecord(record: SheetRecord): Promise<string> {
  const bytes = await pipe(
    new TextEncoder().encode(JSON.stringify(record)),
    new CompressionStream("deflate-raw"),
  );
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join("");
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

/** encodeRecord の逆。読めない文字列なら例外を投げる。 */
export async function decodeRecord(text: string): Promise<SheetRecord> {
  const binary = atob(text.replaceAll("-", "+").replaceAll("_", "/"));
  const bytes = await pipe(
    Uint8Array.from(binary, (char) => char.charCodeAt(0)),
    new DecompressionStream("deflate-raw"),
  );
  const record: unknown = JSON.parse(new TextDecoder().decode(bytes));
  if (!isRecord(record)) throw new Error("演奏の記録ではない");
  return record;
}

async function pipe(
  bytes: Uint8Array<ArrayBuffer>,
  through: CompressionStream | DecompressionStream,
) {
  const stream = new Blob([bytes]).stream().pipeThrough(through);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function isRecord(value: unknown): value is SheetRecord {
  if (typeof value !== "object" || value === null) return false;
  const { song, hits, powers, ranking, at } = value as Record<string, unknown>;
  const songOk =
    typeof song === "string" ||
    (typeof song === "object" && song !== null && Array.isArray((song as EmbeddedSong).sections));
  const counts = (list: unknown) =>
    Array.isArray(list) && list.every((item) => Number.isInteger(item) && item >= 0);
  const rankingOk =
    Array.isArray(ranking) &&
    ranking.every(
      (rank: CheerRank | null) => typeof rank?.name === "string" && typeof rank.points === "number",
    );
  return songOk && counts(hits) && counts(powers) && rankingOk && typeof at === "number";
}

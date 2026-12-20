import { PARTS, type PartId } from "#/config";
import { judgeHit, type Judge } from "#/controller/judge";
import { latestPhaseOf, type Phase } from "#/controller/phase";
import { MY_SONG_ARTIST, createScore, type Section, type Song, type Tone } from "#/score/chart";
import { SONGS } from "#/score/songs";
import { Timeline, toTimeline, type IReadonlyTimeline } from "#/timeline/timeline";

// 演奏の記録。印刷する画面 (/sheet) の URL の # のあとに入れて運ぶ。
// 入れるのは曲と打鍵だけ。判定は、同じ譜面に打鍵を順に当て直せば同じものが出るので入れない。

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
};

type PlayedState = { hits: IReadonlyTimeline<PartId>; phases: IReadonlyTimeline<Phase> };

// now の時点までの演奏を記録にする。入れるのは、演奏が始まってから終わるまでの打鍵。
// まだ演奏が始まっていなければ undefined。
export function recordOf(
  { hits, phases }: PlayedState,
  song: Song,
  now: number,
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
  };
}

/** 記録から起こした演奏。time はどれも、演奏の頭からのミリ秒。 */
export type Replay = {
  song: Song;
  hits: IReadonlyTimeline<PartId>;
  judges: IReadonlyTimeline<Judge>;
};

export function replay(record: SheetRecord): Replay {
  const song = songOf(record.song);
  const notes = toTimeline(createScore(song).entries);
  const hits = new Timeline<PartId>();
  const judges = new Timeline<Judge>();
  let time = 0;
  for (const value of record.hits) {
    const part = PARTS[value % PARTS.length].id;
    time += Math.floor(value / PARTS.length);
    hits.add({ time, value: part });
    judgeHit({ notes, judges }, part, time);
  }
  return { song, hits, judges };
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
  const { song, hits } = value as Record<string, unknown>;
  const songOk =
    typeof song === "string" ||
    (typeof song === "object" && song !== null && Array.isArray((song as EmbeddedSong).sections));
  return songOk && Array.isArray(hits) && hits.every((hit) => Number.isInteger(hit) && hit >= 0);
}

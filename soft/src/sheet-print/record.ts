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
  const packed = packHits(
    hits.between(playing.time, Math.min(now, finished?.time ?? Infinity)).map((hit) => ({
      time: Math.round(hit.time - playing.time),
      part: PARTS.findIndex(({ id }) => id === hit.value),
    })),
  );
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
  for (const hit of unpackHits(record.hits)) {
    const { time } = hit;
    const part = PARTS[hit.part].id;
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

// URL に入れる記録は、QR のマスを減らすために、できるだけ短いバイト列にしてから縮める。
// 打鍵はたいていノーツの近くにあるので、ノーツ 1 つを 1 バイト (叩いた時刻のずれ) で書く。並びは次のとおり。
//   曲とランキングの JSON (長さつき) / 記録にした時刻 (秒) / おうえんパワー (数と、前の値からの差) /
//   パートごとに、ノーツの順で 1 つずつ: 0 = 叩いていない、1〜254 = 1 回叩いた (ずれ)、255 = それ以外 (回数と、それぞれのずれ)
// 打鍵は、同じパートの一番近いノーツにつける。同じ時刻の打鍵は、戻すとパートの順に並ぶ。
const FORMAT = 1;
const ESCAPE = 255;

/** 記録を、URL に書ける文字列にする。バイト列を縮めて、URL 用の Base64 にする。 */
export async function encodeRecord(record: SheetRecord): Promise<string> {
  const out: number[] = [FORMAT];
  const head = new TextEncoder().encode(JSON.stringify([record.song, record.ranking]));
  writeCount(out, head.length);
  out.push(...head);
  writeCount(out, Math.round(record.at / 1000));
  writeCount(out, record.powers.length);
  let last = 0;
  for (const power of record.powers) {
    writeCount(out, zigzag(power - last));
    last = power;
  }
  const hits = unpackHits(record.hits);
  for (const [part, anchors] of anchorsOf(record.song).entries()) {
    const offsets: number[][] = anchors.map(() => []);
    for (const { time } of hits.filter((hit) => hit.part === part)) {
      const index = nearest(anchors, time);
      offsets[index].push(zigzag(time - anchors[index]));
    }
    for (const list of offsets) {
      if (list.length === 0) out.push(0);
      else if (list.length === 1 && list[0] < ESCAPE - 1) out.push(list[0] + 1);
      else {
        out.push(ESCAPE);
        writeCount(out, list.length);
        for (const offset of list) writeCount(out, offset);
      }
    }
  }
  const bytes = await pipe(Uint8Array.from(out), new CompressionStream("deflate-raw"));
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
  let at = 0;
  const readByte = () => {
    if (at >= bytes.length) throw new Error("演奏の記録が途中で切れている");
    return bytes[at++];
  };
  const readCount = () => {
    let value = 0;
    for (let scale = 1; ; scale *= 128) {
      const byte = readByte();
      value += (byte & 127) * scale;
      if (byte < 128) return value;
    }
  };
  if (readByte() !== FORMAT) throw new Error("演奏の記録ではない");
  const headLength = readCount();
  const head: unknown = JSON.parse(new TextDecoder().decode(bytes.subarray(at, at + headLength)));
  at += headLength;
  const [song, ranking] = Array.isArray(head) ? (head as unknown[]) : [];
  const recordedAt = readCount() * 1000;
  const powers: number[] = [];
  for (let count = readCount(), last = 0; count > 0; count--) {
    powers.push((last += unzigzag(readCount())));
  }
  if (!isHead(song, ranking)) throw new Error("演奏の記録ではない");
  const hits: Hit[] = [];
  for (const [part, anchors] of anchorsOf(song).entries()) {
    for (const anchor of anchors) {
      const mark = readByte();
      if (mark === 0) continue;
      if (mark !== ESCAPE) {
        hits.push({ time: anchor + unzigzag(mark - 1), part });
        continue;
      }
      for (let count = readCount(); count > 0; count--) {
        hits.push({ time: anchor + unzigzag(readCount()), part });
      }
    }
  }
  const record = { song, hits: packHits(hits), powers, ranking, at: recordedAt };
  if (!isRecord(record)) throw new Error("演奏の記録ではない");
  return record;
}

type Hit = { time: number; part: number };

/** 時刻は演奏の頭からのミリ秒 (整数)、part は PARTS の番号。時刻の順に並べて、SheetRecord の hits の形にする。 */
function packHits(hits: Hit[]): number[] {
  let last = 0;
  return [...hits]
    .sort((a, b) => a.time - b.time || a.part - b.part)
    .map(({ time, part }) => {
      const value = (time - last) * PARTS.length + part;
      last = time;
      return value;
    });
}

function unpackHits(packed: number[]): Hit[] {
  let time = 0;
  return packed.map((value) => {
    time += Math.floor(value / PARTS.length);
    return { time, part: value % PARTS.length };
  });
}

// パートごとの、ノーツの時刻 (ミリ秒に丸める)。ノーツのないパートは、演奏の頭を 1 つだけ置く。
function anchorsOf(song: SheetRecord["song"]): number[][] {
  const notes = createScore(songOf(song)).entries;
  return PARTS.map(({ id }) => {
    const times = notes.filter((note) => note.value === id).map((note) => Math.round(note.time));
    return times.length > 0 ? times.sort((a, b) => a - b) : [0];
  });
}

/** 同じ近さなら、先のほう。 */
function nearest(anchors: number[], time: number): number {
  let best = 0;
  for (const [index, anchor] of anchors.entries()) {
    if (Math.abs(anchor - time) < Math.abs(anchors[best] - time)) best = index;
  }
  return best;
}

/** 0 以上の整数を、7 ビットずつ下の桁から書く。 */
function writeCount(out: number[], value: number) {
  for (; value >= 128; value = Math.floor(value / 128)) out.push((value % 128) + 128);
  out.push(value);
}

const zigzag = (value: number) => (value < 0 ? -2 * value - 1 : 2 * value);
const unzigzag = (value: number) => (value % 2 ? -(value + 1) / 2 : value / 2);

async function pipe(
  bytes: Uint8Array<ArrayBuffer>,
  through: CompressionStream | DecompressionStream,
) {
  const stream = new Blob([bytes]).stream().pipeThrough(through);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function isHead(song: unknown, ranking: unknown): song is SheetRecord["song"] {
  return isRecord({ song, hits: [], powers: [], ranking, at: 0 });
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

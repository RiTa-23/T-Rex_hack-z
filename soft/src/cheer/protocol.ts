import { CHEER, PARTS } from "#/config";
import type { PhaseOrWaiting } from "#/controller/phase";

// スマホ・サーバー・ゲーム画面がやりとりする内容。送る前後の形をここにそろえる。

/** サーバーの Durable Object (CheerRoom) を指す名前。partyserver が wrangler.jsonc の name から決める。 */
export const CHEER_PARTY = "cheer-room";

/** つなぐ側の役目。screen はゲーム画面、audience は応援する人のスマホ。 */
export type CheerRole = "screen" | "audience";

/** 応援のようす。rest は振っていない、swing は振っている、rhythm は曲のテンポに合わせて振っている。 */
export type CheerLevel = "rest" | "swing" | "rhythm";

/** 会場全体の応援の集計。人数で数える。 */
export type CheerTally = {
  /** 参加している人。 */
  audience: number;
  /** そのうち、いま振っている人。rhythm の人も含む。 */
  swinging: number;
  /** そのうち、曲のテンポに合わせて振っている人。 */
  inRhythm: number;
  /** 1 人 1 文字で、参加した順に並べたもの。曲のテンポに合わせて振っている人は 1、ほかは 0。 */
  lights: string;
  /** 1 人 1 文字で、lights と同じ順に並べたもの。その人のペンライトの色を、PARTS の番号で表す。 */
  parts: string;
};

/**
 * ゲーム画面の進み具合。ゲーム画面が送り、サーバーがスマホに配る。
 * 時刻は送った瞬間から「あと何ミリ秒か」で表す。端末ごとに時計がずれていても、そのまま使えるようにするため。
 */
export type CheerStage = {
  phase: PhaseOrWaiting;
  /** 曲の 1 拍の長さ。 */
  beatMs: number;
  /** 演奏が始まってから、曲の最初の小節の頭までのミリ秒。拍の位置を合わせるのに使う。 */
  firstBarMs: number;
  /** 演奏が始まるまで。始まったあとは負になる。始まるのを待っているあいだは null。 */
  playInMs: number | null;
  /** 応援のゲージ。0 が空で 1 が満タン。おうえんパワーが出ているあいだは、残り時間を表す。 */
  gauge: number;
  /** おうえんパワーが終わるまで。出ていなければ null。 */
  powerLeftMs: number | null;
  /** チーム全体の点数。 */
  points: number;
};

/** stage の時刻を、ms ミリ秒だけ後から見たものにする。届くまでにかかった時間を差し引くときに使う。 */
export function ageStage(stage: CheerStage, ms: number): CheerStage {
  const powerLeftMs = stage.powerLeftMs === null ? null : stage.powerLeftMs - ms;
  return {
    ...stage,
    playInMs: stage.playInMs === null ? null : stage.playInMs - ms,
    powerLeftMs: powerLeftMs !== null && powerLeftMs > 0 ? powerLeftMs : null,
  };
}

/** 1 人ぶんの、最後に届いた応援のようす。at は届いた時刻 (ミリ秒)。part はペンライトの色 (PARTS の番号)。 */
export type CheerReport = { level: CheerLevel; at: number; part?: number };

// 参加している人ぶんの報告を、渡された順に集計する。まだ何も届いていない人は undefined か null で渡す。
// 長く届いていない報告は、振っていないものとみなす。つながったまま電波が切れたスマホが、
// 振っている人として残り続けないようにするため。
export function tallyCheers(
  reports: Iterable<CheerReport | null | undefined>,
  now: number,
): CheerTally {
  const tally: CheerTally = { audience: 0, swinging: 0, inRhythm: 0, lights: "", parts: "" };
  for (const report of reports) {
    tally.audience += 1;
    const fresh = report && now - report.at <= CHEER.send.expireMs;
    const level = fresh ? report.level : "rest";
    if (level !== "rest") tally.swinging += 1;
    if (level === "rhythm") tally.inRhythm += 1;
    tally.lights += level === "rhythm" ? "1" : "0";
    tally.parts += String(report?.part ?? 0);
  }
  return tally;
}

/**
 * 新しく参加した人のペンライトの色を、PARTS の番号で決める。taken はほかの人の色。
 * つなぎ直した人は前と同じ色 (wanted) のままにする。スマホとゲーム画面で色がずれないようにするため。
 * 初めての人には、いちばん少ない色を渡す。同じ色の人が並ぶと、自分のペンライトを見分けにくい。
 */
export function choosePart(taken: Iterable<number>, wanted?: number): number {
  if (isPart(wanted)) return wanted;
  const counts = PARTS.map(() => 0);
  for (const part of taken) if (isPart(part)) counts[part] += 1;
  return counts.indexOf(Math.min(...counts));
}

/** 文字列で届いた色 (接続の query など) を読む。決めた形でなければ undefined。 */
export function readPart(value: string | null | undefined): number | undefined {
  if (value === null || value === undefined || !/^\d$/.test(value)) return undefined;
  const part = Number(value);
  return isPart(part) ? part : undefined;
}

function isPart(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0 && (value as number) < PARTS.length;
}

// 届いた文字列を読む。誰でもつなげるので、決めた形でなければ undefined にして捨てる。

export function parseLevel(message: unknown): CheerLevel | undefined {
  const level = parse(message)?.level;
  return level === "rest" || level === "swing" || level === "rhythm" ? level : undefined;
}

const PHASES: readonly PhaseOrWaiting[] = ["waiting", "countdown", "playing", "finished", "result"];

/**
 * ゲーム画面の進み具合を読む。{ stage: null } は「ゲーム画面がつながっていない」で、null を返す。
 * 決めた形でなければ undefined。
 */
export function parseStage(message: unknown): CheerStage | null | undefined {
  const body = parse(message);
  if (!body || !("stage" in body)) return undefined;
  if (body.stage === null) return null;
  const stage = body.stage as Record<string, unknown> | undefined;
  if (typeof stage !== "object" || stage === null) return undefined;
  const { phase, beatMs, firstBarMs, playInMs, gauge, powerLeftMs, points } = stage;
  const { min, max } = CHEER.beatRangeMs;
  if (!PHASES.includes(phase as PhaseOrWaiting)) return undefined;
  if (!isFinite(beatMs) || beatMs < min || beatMs > max) return undefined;
  if (!isFinite(firstBarMs) || firstBarMs < 0) return undefined;
  if (playInMs !== null && !isFinite(playInMs)) return undefined;
  if (!isFinite(gauge) || gauge < 0 || gauge > 1) return undefined;
  if (powerLeftMs !== null && (!isFinite(powerLeftMs) || powerLeftMs <= 0)) return undefined;
  if (!isFinite(points) || points < 0) return undefined;
  return {
    phase: phase as PhaseOrWaiting,
    beatMs,
    firstBarMs,
    playInMs,
    gauge,
    powerLeftMs,
    points,
  };
}

// 往復の時間を測るためのやりとり。送った側の時刻を入れて送り、相手はそのまま送り返す。

export function parsePing(message: unknown): number | undefined {
  const ping = parse(message)?.ping;
  return isFinite(ping) ? ping : undefined;
}

export function parsePong(message: unknown): number | undefined {
  const pong = parse(message)?.pong;
  return isFinite(pong) ? pong : undefined;
}

export function parsePart(message: unknown): number | undefined {
  const part = parse(message)?.part;
  return isPart(part) ? part : undefined;
}

export function parseTally(message: unknown): CheerTally | undefined {
  const { audience, swinging, inRhythm, lights, parts } = parse(message) ?? {};
  if (!isCount(audience) || !isCount(swinging) || !isCount(inRhythm)) return undefined;
  if (typeof lights !== "string" || lights.length !== audience) return undefined;
  if (typeof parts !== "string" || parts.length !== audience) return undefined;
  if (Array.from(parts).some((part) => readPart(part) === undefined)) return undefined;
  return { audience, swinging, inRhythm, lights, parts };
}

function isFinite(value: unknown): value is number {
  return Number.isFinite(value);
}

function isCount(value: unknown): value is number {
  return Number.isInteger(value) && (value as number) >= 0;
}

function parse(message: unknown): Record<string, unknown> | undefined {
  if (typeof message !== "string") return undefined;
  try {
    const value: unknown = JSON.parse(message);
    return typeof value === "object" && value !== null
      ? (value as Record<string, unknown>)
      : undefined;
  } catch {
    return undefined;
  }
}

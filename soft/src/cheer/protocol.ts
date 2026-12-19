import { CHEER, PARTS } from "#/config";
import type { PhaseOrWaiting } from "#/controller/phase";

// スマホ・サーバー・ゲーム画面がやりとりする内容。送る前後の形をここにそろえる。

/** サーバーの Durable Object (CheerRoom) を指す名前。partyserver が wrangler.jsonc の name から決める。 */
export const CHEER_PARTY = "cheer-room";

/** つなぐ側の役目。screen はゲーム画面、audience は応援する人のスマホ。 */
export type CheerRole = "screen" | "audience";

/** 応援のようす。rest は振っていない、swing は振っている、rhythm は曲のテンポに合わせて振っている。 */
export type CheerLevel = "rest" | "swing" | "rhythm";

/** 集計の lights と parts で、空いている席を表す文字。 */
export const EMPTY_SEAT = "-";

/** 会場全体の応援の集計のうち、人数で数えるもの。 */
export type CheerCount = {
  /** 参加している人。lights のうち、空いている席でないものの数。 */
  audience: number;
  /** そのうち、いま振っている人。rhythm の人も含む。 */
  swinging: number;
  /** そのうち、曲のテンポに合わせて振っている人。 */
  inRhythm: number;
  /**
   * 1 席 1 文字で、席番号の順に並べたもの。曲のテンポに合わせて振っている人は 1、ほかは 0、空いている席は EMPTY_SEAT。
   * 席番号は参加してから抜けるまで変わらないので、前の人が抜けても後ろの人の位置はずれない。
   */
  lights: string;
  /** 1 席 1 文字で、lights と同じ順に並べたもの。その席の人のペンライトの色を PARTS の番号で、空いている席は EMPTY_SEAT で表す。 */
  parts: string;
};

/** ランキングの 1 行。名前と、おうえんポイント。 */
export type CheerRank = { name: string; points: number };

/** 会場全体の応援の集計。サーバーがゲーム画面に送る。ranking は、おうえんポイントの多い順の上位。 */
export type CheerTally = CheerCount & { ranking: CheerRank[] };

/**
 * スマホに送る、ランキング。top は上位、place はその人の順位、of は参加している人数。
 * まだポイントがなければ place は null。
 */
export type CheerBoard = { top: CheerRank[]; place: number | null; of: number };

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
  /** 超音波モードで流している音の区切り。超音波モードでないとき・まだ流していないときは書かない。 */
  beacon?: CheerBeacon;
};

/**
 * 超音波モードで、ゲーム画面のスピーカーから流している音の区切り。
 * nextInMs 後にフレームの頭 (チャープ) がスピーカーから出て、そのあと periodMs ごとに出る。
 * スマホは、実際に聞こえた時刻と比べて、音が届くまでの遅れを測る。
 */
export type CheerBeacon = { nextInMs: number; periodMs: number };

/** stage の時刻を、ms ミリ秒だけ後から見たものにする。届くまでにかかった時間を差し引くときに使う。 */
export function ageStage(stage: CheerStage, ms: number): CheerStage {
  const powerLeftMs = stage.powerLeftMs === null ? null : stage.powerLeftMs - ms;
  return {
    ...stage,
    playInMs: stage.playInMs === null ? null : stage.playInMs - ms,
    powerLeftMs: powerLeftMs !== null && powerLeftMs > 0 ? powerLeftMs : null,
    ...(stage.beacon && { beacon: { ...stage.beacon, nextInMs: stage.beacon.nextInMs - ms } }),
  };
}

/**
 * 参加するときの名前を整える。前後の空白と制御文字を除き、CHEER.name.maxLength 文字までにする。
 * 文字数は見た目の 1 文字ずつ (コードポイント) で数える。何も残らなければ空文字。
 */
export function cleanName(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const chars = Array.from(
    raw
      .normalize("NFC")
      .replace(/\p{Cc}/gu, "")
      .trim(),
  );
  return chars.slice(0, CHEER.name.maxLength).join("").trim();
}

/**
 * 1 人ぶんの、最後に届いた応援のようす。at は届いた時刻 (ミリ秒)。
 * seat は席番号、part はペンライトの色 (PARTS の番号)。
 */
export type CheerReport = { level: CheerLevel; at: number; seat: number; part: number };

// 参加している人ぶんの報告を、席番号の位置に並べて集計する。誰もいない席は EMPTY_SEAT で埋める。
// 長く届いていない報告は、振っていないものとみなす。つながったまま電波が切れたスマホが、
// 振っている人として残り続けないようにするため。
export function tallyCheers(reports: Iterable<CheerReport>, now: number): CheerCount {
  const tally: CheerCount = { audience: 0, swinging: 0, inRhythm: 0, lights: "", parts: "" };
  const lights: string[] = [];
  const parts: string[] = [];
  for (const report of reports) {
    tally.audience += 1;
    const fresh = now - report.at <= CHEER.send.expireMs;
    const level = fresh ? report.level : "rest";
    if (level !== "rest") tally.swinging += 1;
    if (level === "rhythm") tally.inRhythm += 1;
    lights[report.seat] = level === "rhythm" ? "1" : "0";
    parts[report.seat] = String(report.part);
  }
  // 抜けた人の席は、配列の穴になっている。Array.from で穴を undefined にしてから埋める。
  tally.lights = Array.from(lights, (light) => light ?? EMPTY_SEAT).join("");
  tally.parts = Array.from(parts, (part) => part ?? EMPTY_SEAT).join("");
  return tally;
}

/**
 * 新しく参加した人の席番号を決める。taken はほかの人の席番号。
 * つなぎ直した人は、前の席 (wanted) が空いていればそこに戻す。ゲーム画面のペンライトの場所がずれないようにするため。
 * そうでなければ、空いている中でいちばん小さい番号を渡す。ペンライトが前から詰めて並ぶように。
 */
export function chooseSeat(taken: Iterable<number>, wanted?: number): number {
  const used = new Set(taken);
  if (isSeat(wanted) && !used.has(wanted)) return wanted;
  let seat = 0;
  while (used.has(seat)) seat += 1;
  return seat;
}

/** 文字列で届いた席番号 (接続の query など) を読む。決めた形でなければ undefined。 */
export function readSeat(value: string | null | undefined): number | undefined {
  if (value === null || value === undefined || !/^(0|[1-9]\d*)$/.test(value)) return undefined;
  const seat = Number(value);
  return isSeat(seat) ? seat : undefined;
}

// 頼まれた席番号として受け付けるか。大きすぎる番号は、集計の文字列が長くなりすぎるので受け付けない。
function isSeat(value: unknown): value is number {
  return (
    Number.isInteger(value) && (value as number) >= 0 && (value as number) < CHEER.maxWantedSeat
  );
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

/** スマホが送る、この曲でためたおうえんポイント。決めた形でなければ undefined。 */
export function parsePoints(message: unknown): number | undefined {
  const points = parse(message)?.points;
  return isPoints(points) ? points : undefined;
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
  const { phase, beatMs, firstBarMs, playInMs, gauge, powerLeftMs, points, beacon } = stage;
  const { min, max } = CHEER.beatRangeMs;
  if (!PHASES.includes(phase as PhaseOrWaiting)) return undefined;
  if (!isFinite(beatMs) || beatMs < min || beatMs > max) return undefined;
  if (!isFinite(firstBarMs) || firstBarMs < 0) return undefined;
  if (playInMs !== null && !isFinite(playInMs)) return undefined;
  if (!isFinite(gauge) || gauge < 0 || gauge > 1) return undefined;
  if (powerLeftMs !== null && (!isFinite(powerLeftMs) || powerLeftMs <= 0)) return undefined;
  if (!isFinite(points) || points < 0) return undefined;
  const parsedBeacon = parseBeacon(beacon);
  if (parsedBeacon === null) return undefined;
  return {
    phase: phase as PhaseOrWaiting,
    beatMs,
    firstBarMs,
    playInMs,
    gauge,
    powerLeftMs,
    points,
    ...(parsedBeacon && { beacon: parsedBeacon }),
  };
}

// 進み具合に入っている、超音波の音の区切り。書いていなければ undefined、決めた形でなければ null。
function parseBeacon(value: unknown): CheerBeacon | undefined | null {
  if (value === undefined) return undefined;
  if (typeof value !== "object" || value === null) return null;
  const { nextInMs, periodMs } = value as Record<string, unknown>;
  const { min, max } = CHEER.beaconPeriodMs;
  if (!isFinite(nextInMs) || !isFinite(periodMs) || periodMs < min || periodMs > max) return null;
  return { nextInMs, periodMs };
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

/** 参加したときにサーバーから届く、ペンライトの色と席番号。{ part, seat } の形でなければ undefined。 */
export function parseSeating(message: unknown): { part: number; seat: number } | undefined {
  const { part, seat } = parse(message) ?? {};
  return isPart(part) && isCount(seat) ? { part, seat } : undefined;
}

export function parseTally(message: unknown): CheerTally | undefined {
  const { audience, swinging, inRhythm, lights, parts, ranking } = parse(message) ?? {};
  if (!isCount(audience) || !isCount(swinging) || !isCount(inRhythm)) return undefined;
  if (typeof lights !== "string" || typeof parts !== "string") return undefined;
  if (lights.length !== parts.length) return undefined;
  // 席ごとに、空いているか、光りと色がそろっているかを確かめる。
  let seated = 0;
  for (let seat = 0; seat < lights.length; seat++) {
    const [light, part] = [lights[seat], parts[seat]];
    if (light === EMPTY_SEAT && part === EMPTY_SEAT) continue;
    if ((light !== "0" && light !== "1") || readPart(part) === undefined) return undefined;
    seated += 1;
  }
  if (seated !== audience) return undefined;
  const ranks = parseRanks(ranking);
  if (!ranks) return undefined;
  return { audience, swinging, inRhythm, lights, parts, ranking: ranks };
}

/** スマホに届いた、ランキング。{ board: ... } の形でなければ undefined。 */
export function parseBoard(message: unknown): CheerBoard | undefined {
  const board = parse(message)?.board as Record<string, unknown> | undefined;
  if (typeof board !== "object" || board === null) return undefined;
  const { top, place, of } = board;
  const ranks = parseRanks(top);
  if (!ranks || !isCount(of)) return undefined;
  if (place !== null && (!isCount(place) || place < 1 || place > of)) return undefined;
  return { top: ranks, place, of };
}

function parseRanks(value: unknown): CheerRank[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const ranks: CheerRank[] = [];
  for (const rank of value as unknown[]) {
    if (typeof rank !== "object" || rank === null) return undefined;
    const { name, points } = rank as Record<string, unknown>;
    if (typeof name !== "string" || cleanName(name) !== name || !isPoints(points)) return undefined;
    ranks.push({ name, points });
  }
  return ranks;
}

function isPoints(value: unknown): value is number {
  return isCount(value) && value <= CHEER.points.max;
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

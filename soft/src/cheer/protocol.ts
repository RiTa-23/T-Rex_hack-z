import { CHEER } from "#/config";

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
};

/** 1 人ぶんの、最後に届いた応援のようす。at は届いた時刻 (ミリ秒)。 */
export type CheerReport = { level: CheerLevel; at: number };

// 参加している人ぶんの報告を集計する。まだ何も届いていない人は undefined か null で渡す。
// 長く届いていない報告は、振っていないものとみなす。つながったまま電波が切れたスマホが、
// 振っている人として残り続けないようにするため。
export function tallyCheers(
  reports: Iterable<CheerReport | null | undefined>,
  now: number,
): CheerTally {
  const tally: CheerTally = { audience: 0, swinging: 0, inRhythm: 0 };
  for (const report of reports) {
    tally.audience += 1;
    if (!report || report.level === "rest" || now - report.at > CHEER.send.expireMs) continue;
    tally.swinging += 1;
    if (report.level === "rhythm") tally.inRhythm += 1;
  }
  return tally;
}

/** 応援の量。振っている人のうち、曲のテンポに合っている人の割合。誰も振っていなければ 0。 */
// 参加している人数で割ると、見ているだけの人が増えるほど不利になるので、振っている人で割る。
export function cheerRatio({ swinging, inRhythm }: CheerTally): number {
  return swinging === 0 ? 0 : inRhythm / swinging;
}

// 届いた文字列を読む。誰でもつなげるので、決めた形でなければ undefined にして捨てる。

export function parseLevel(message: unknown): CheerLevel | undefined {
  const level = parse(message)?.level;
  return level === "rest" || level === "swing" || level === "rhythm" ? level : undefined;
}

export function parseBeat(message: unknown): number | undefined {
  const beatMs = parse(message)?.beatMs;
  const { min, max } = CHEER.beatRangeMs;
  return typeof beatMs === "number" && beatMs >= min && beatMs <= max ? beatMs : undefined;
}

export function parseTally(message: unknown): CheerTally | undefined {
  const { audience, swinging, inRhythm } = parse(message) ?? {};
  if (!isCount(audience) || !isCount(swinging) || !isCount(inRhythm)) return undefined;
  return { audience, swinging, inRhythm };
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

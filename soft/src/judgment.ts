import type { PartId } from "#/config";

/** 判定の良し悪し。いまは Good だけ。 */
export type Grade = "good";

/** 取れたノーツ 1 つぶんの判定。 */
export type Judgment = { part: PartId; grade: Grade };

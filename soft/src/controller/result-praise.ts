import type { ResultSummary } from "#/controller/result";

// 達成を優先し、それ以外はチーム全体のたたけた割合に応じてほめる。
export function resultPraise(result: Pick<ResultSummary, "parts" | "percentage">) {
  const ap = result.parts.find(({ ap }) => ap);
  if (ap) return { text: `${ap.part.name}が ぜんぶ ぴったり！`, celebration: "ap" } as const;
  const fc = result.parts.find(({ fc }) => fc);
  if (fc) return { text: `${fc.part.name}が フルコンボ！ すごいね！`, celebration: "fc" } as const;
  if (result.percentage >= 80)
    return { text: "みんなの いきが ぴったりだったね！", celebration: "great" } as const;
  if (result.percentage >= 50)
    return { text: "みんなで すてきな えんそうが できたね！", celebration: "good" } as const;
  return { text: "みんなで たたいて たのしかったね！", celebration: "good" } as const;
}

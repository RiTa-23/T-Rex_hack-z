import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router";
import { PARTS } from "#/config";
import { hitPercentage, type ResultSummary } from "#/controller/result";
import { ResultScreen } from "#/renderer/result-screen";

export const Route = createFileRoute("/result")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw redirect({ to: "/" });
  },
  component: ResultPreview,
});

function ResultPreview() {
  const navigate = useNavigate();
  const parts = PARTS.map((part, index) => {
    const perfect = 12 + index * 2;
    const good = 21 - index;
    const hits = perfect + good;
    return {
      part,
      counts: { perfect, good, miss: 40 - hits },
      percentage: hitPercentage(hits, 40),
    };
  });
  const preview: ResultSummary = {
    percentage: parts.reduce((sum, part) => sum + part.percentage, 0) / parts.length,
    points: 3767,
    best: [PARTS[3]],
    ranking: [],
    parts,
  };
  return <ResultScreen result={preview} onBack={() => void navigate({ to: "/" })} />;
}

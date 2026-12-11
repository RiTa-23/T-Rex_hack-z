import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/play")({ component: Play });

function Play() {
  return (
    <div className="p-8">
      <h1 className="text-4xl font-bold">Play</h1>
      <p className="mt-4 text-lg">ここにゲーム画面を作る。</p>
    </div>
  );
}

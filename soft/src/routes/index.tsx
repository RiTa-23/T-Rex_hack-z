import { Link, createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-8">
      <h1 className="text-4xl font-bold">T-Rex hack-z</h1>
      <Link
        to="/play"
        className="rounded-xl bg-emerald-500 px-8 py-4 text-2xl font-bold text-white hover:bg-emerald-400"
      >
        Play
      </Link>
    </div>
  );
}

import { createFileRoute, lazyRouteComponent, notFound } from "@tanstack/react-router";

export const Route = createFileRoute("/sound-test")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  // 本番のビルドにはページのコードごと入れない。
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("#/dev-tools/sound-test"), "SoundTest")
    : undefined,
});

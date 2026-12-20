import { createFileRoute, lazyRouteComponent, notFound } from "@tanstack/react-router";

export const Route = createFileRoute("/hid-test")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound();
  },
  // 本番のビルドにはページのコードごと入れない。
  component: import.meta.env.DEV
    ? lazyRouteComponent(() => import("#/dev-tools/hid-test"), "HidTest")
    : undefined,
});

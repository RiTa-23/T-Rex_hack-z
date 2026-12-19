import { createFileRoute, lazyRouteComponent, notFound } from "@tanstack/react-router";

export const Route = createFileRoute("/hid-test")({
  beforeLoad: () => {
    if (!__DEV_TOOLS__) throw notFound();
  },
  // 本番のビルドにはページのコードごと入れない。
  component: __DEV_TOOLS__
    ? lazyRouteComponent(() => import("#/dev-tools/hid-test"), "HidTest")
    : undefined,
});

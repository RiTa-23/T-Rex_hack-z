import { HeadContent, Scripts, createRootRoute } from "@tanstack/react-router";
import { TanStackRouterDevtoolsPanel } from "@tanstack/react-router-devtools";
import { TanStackDevtools } from "@tanstack/react-devtools";

import appleTouchIcon from "#/assets/favicon/apple-touch-icon.png";
// 小さい絵は HTML に埋め込まれてしまうので、?no-inline でファイルのまま配る。
import favicon32 from "#/assets/favicon/favicon-32.png?no-inline";
import favicon from "#/assets/favicon/favicon.svg?no-inline";
import { LOGO } from "#/config";

import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: "utf-8",
      },
      {
        name: "viewport",
        content: "width=device-width, initial-scale=1",
      },
      {
        title: LOGO.name,
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      // タブのアイコン。SVG を出せないブラウザは PNG を使う。
      { rel: "icon", type: "image/svg+xml", href: favicon },
      { rel: "icon", type: "image/png", sizes: "32x32", href: favicon32 },
      { rel: "apple-touch-icon", href: appleTouchIcon },
    ],
  }),
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <TanStackDevtools
          config={{
            position: "bottom-right",
          }}
          plugins={[
            {
              name: "Tanstack Router",
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  );
}

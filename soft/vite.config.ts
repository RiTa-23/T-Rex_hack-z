import { defineConfig, lazyPlugins } from "vite-plus";
import { devtools } from "@tanstack/devtools-vite";

import { tanstackStart } from "@tanstack/react-start/plugin/vite";

import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";

const config = defineConfig(({ command, mode }) => ({
  fmt: { ignorePatterns: ["src/routeTree.gen.ts"] },
  lint: {
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    options: { typeAware: true, typeCheck: true },
  },
  resolve: { tsconfigPaths: true },
  // 開発用の機能は、開発サーバーと DEV_TOOLS=1 を付けたビルドにだけ入れる。
  define: { __DEV_TOOLS__: String(command === "serve" || process.env.DEV_TOOLS === "1") },
  plugins: lazyPlugins(() => [
    devtools(),
    // テストは Node で走らせる。Workers ランタイムを立てるプラグインはテスト時には外す。
    // 判定は TanStack Start と同じ (vitest が既定の mode "test" で設定を読むとき)。
    ...(command === "serve" && mode === "test" && process.env.VITEST
      ? []
      : [cloudflare({ viteEnvironment: { name: "ssr" } })]),
    tailwindcss(),
    tanstackStart(),
    viteReact(),
  ]),
}));

export default config;

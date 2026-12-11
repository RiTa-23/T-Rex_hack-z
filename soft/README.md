# soft

Web アプリ本体。TanStack Start (React) を Cloudflare Workers にデプロイする。ツールチェーンは Vite+ (`vp`)。

## セットアップ

[Vite+](https://viteplus.dev/guide/) の `vp` を入れたうえで:

```sh
cd soft
vp install
vp dev        # http://localhost:3000
```

## コマンド

| コマンド        | 内容                                                |
| --------------- | --------------------------------------------------- |
| `vp dev`        | 開発サーバー                                        |
| `vp check`      | フォーマット・lint・型チェック (`--fix` で自動修正) |
| `vp build`      | 本番ビルド                                          |
| `vp run deploy` | ビルドして Cloudflare Workers にデプロイ            |

## ディレクトリ

- `src/routes/` — 画面 (ファイルベースルーティング)
- `wrangler.jsonc` — Cloudflare Workers の設定

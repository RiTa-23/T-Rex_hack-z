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

## デプロイ

本番の URL は https://t-rex-hack-z.rita-tifrt.workers.dev 。`soft/` の変更が `main` に入ると、CI の検査とビルドが通ったあとに自動でデプロイされる。

デプロイには GitHub の Secrets に登録した `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` を使う。

## ディレクトリ

- `src/routes/` — 画面 (ファイルベースルーティング)
- `wrangler.jsonc` — Cloudflare Workers の設定

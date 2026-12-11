# T-Rex_hack-z

ハックツハッカソン ティラノカップのチームリポジトリ。ハードウェアと連動する Web ゲームを作る。

## 構成

- `hard/` — ハードウェア側 (ファームウェア・回路など)
- `soft/` — Web アプリ。TanStack Start (React) を Cloudflare Workers にデプロイする

## 作業の流れ (固定)

変更は必ず次の順で進める。`main` に直接コミット・push しない。

1. **ブランチ + ワークツリーを作る。** 最新の `origin/main` から切る。
   ```sh
   git fetch origin
   git worktree add .worktrees/<名前> -b <種類>/<名前> origin/main
   ```
   ブランチ名の種類は `feat` / `fix` / `docs` / `chore`。例: `feat/play-page`
2. **ワークツリーの中で作業する。** `soft/` を触るなら最初に `vp install` が必要 (`node_modules` はワークツリーごと)。
3. **確認する。** `soft/` で `vp check` と `vp build` が通ること。
4. **コミットして push し、PR を作る。** タイトルと本文は日本語。
5. **Squash merge する。** マージはユーザーの OK をもらってから。マージ後はリモートブランチも消す。
6. **片付ける。**
   ```sh
   git worktree remove .worktrees/<名前>
   git branch -D <種類>/<名前>
   git pull   # メインのチェックアウトで
   ```

1 つの PR には 1 つの話題だけを入れる。

## soft/ のコマンド

`soft/` で実行する。ツールチェーンは Vite+ (`vp`)、パッケージマネージャは pnpm (`vp` 経由で使う)。

| コマンド           | 内容                                                |
| ------------------ | --------------------------------------------------- |
| `vp install`       | 依存のインストール                                  |
| `vp dev`           | 開発サーバー (http://localhost:3000)                |
| `vp check`         | フォーマット・lint・型チェック (`--fix` で自動修正) |
| `vp build`         | 本番ビルド                                          |
| `vp add <package>` | 依存の追加                                          |
| `vp run deploy`    | ビルドして Cloudflare Workers にデプロイ            |

## soft/ の決まりごと

- 画面は `src/routes/` のファイルベースルーティング。`src/routes/play.tsx` が `/play` になる。
- `src/routeTree.gen.ts` は自動生成。手で編集しない。ルートを足したら `vp dev` か `vp build` で更新し、一緒にコミットする。
- `vite` / `vitest` のものは `vite-plus` から import する (`import { defineConfig } from "vite-plus"`)。
- `src/` 内の import は `#/` エイリアスを使う (`#/components/Foo`)。
- ESLint / Prettier / Biome は入れない。lint とフォーマットの設定は `vite.config.ts` にある。
- コミットメッセージ、PR、コード中のコメントは日本語。

## 予定している技術 (未導入)

依存だけ入っていて、コードはまだない。使い始めるときに構成を決める。

- ルーム管理・接続確立: Durable Objects + partyserver (WebSocket)
- プレイ中の通信: WebRTC
- 描画: PixiJS
- 状態管理: Zustand

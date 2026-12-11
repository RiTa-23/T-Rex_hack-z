# CLAUDE.md

Claude Code などの AI エージェントがこのリポジトリで作業するときの基準。[AGENTS.md](AGENTS.md) からも参照していて、他のエージェントも同じ基準を読む。

## リポジトリ概要

ハックツハッカソン ティラノカップのチームリポジトリ。ハードウェアと連動する Web ゲームを作る。

- `hard/` — ハードウェア側 (ファームウェア・回路など)
- `soft/` — Web アプリ。TanStack Start (React) を Cloudflare Workers にデプロイする

## 正となる場所

事実は正の 1 箇所にだけ書く。他ではリンクのみ (要約の再記述もしない)。

| 対象                           | 正                                                                         |
| ------------------------------ | -------------------------------------------------------------------------- |
| 作業の流れ・レビュー基準       | このファイル                                                               |
| `soft/` のセットアップ・コマンド | [soft/README.md](soft/README.md)                                           |
| lint・フォーマットの設定       | [soft/vite.config.ts](soft/vite.config.ts)                                 |
| Cloudflare Workers の設定      | [soft/wrangler.jsonc](soft/wrangler.jsonc)                                 |
| 依存とそのバージョン           | [soft/package.json](soft/package.json)                                     |
| チーム共有スキル               | [.claude/skills/](.claude/skills/)                                         |
| タスク                         | [GitHub Issues](https://github.com/RiTa-23/T-Rex_hack-z/issues)            |

## 作業の流れ (固定)

変更は必ず次の順で進める。**`main` へ直接コミット・push しない。**

1. **ブランチ + ワークツリーを作る。** 最新の `origin/main` から切る。
   ```sh
   git fetch origin
   git worktree add .claude/worktrees/<名前> -b <種類>/<名前> origin/main
   ```
   種類は `feat` / `fix` / `docs` / `chore`、名前は英語ケバブケース。例: `feat/play-page`
2. **ワークツリーの中で作業する。** `soft/` を触るなら最初に `vp install` が必要 (`node_modules` はワークツリーごと)。
3. **確認する。** `soft/` で `vp check` と `vp build` が通ること。
4. **コミットして push する。** [commit スキル](.claude/skills/commit/SKILL.md)
5. **PR を作る。** [pr スキル](.claude/skills/pr/SKILL.md)
6. **Squash merge して片付ける。** マージはユーザーの OK をもらってから。[merge スキル](.claude/skills/merge/SKILL.md)

1 つの PR には 1 つの話題だけを入れる。レビューが付いたら [fix-review スキル](.claude/skills/fix-review/SKILL.md) で対応する。

## 運用ルール

- コミットメッセージ・PR・コード中のコメントは日本語。
- コミットと PR のタイトルは `feat:` `fix:` `docs:` `chore:` の型プレフィックス + 日本語の要約。
- 依存のバージョンは [.claude/rules/versions.md](.claude/rules/versions.md) に従って決める。
- ローカルで動かして URL を案内するときは [.claude/rules/local-dev.md](.claude/rules/local-dev.md) に従う。
- 機密情報 (`.env`・credentials・鍵・API キー) をコミットしない。このリポジトリは public。

## soft/ の決まりごと

- ツールチェーンは Vite+ (`vp`)、パッケージマネージャは pnpm (`vp` 経由で使う)。コマンドは [soft/README.md](soft/README.md)。
- 画面は `src/routes/` のファイルベースルーティング。`src/routes/play.tsx` が `/play` になる。
- `src/routeTree.gen.ts` は自動生成。手で編集しない。ルートを足したら `vp dev` か `vp build` で更新し、一緒にコミットする。
- `vite` / `vitest` のものは `vite-plus` から import する (`import { defineConfig } from "vite-plus"`)。
- `src/` 内の import は `#/` エイリアスを使う (`#/components/Foo`)。
- ESLint / Prettier / Biome は入れない。

## 予定している技術 (未導入)

依存だけ入っていて、コードはまだない。使い始めるときに構成を決める。

- ルーム管理・接続確立: Durable Objects + partyserver (WebSocket)
- プレイ中の通信: WebRTC
- 描画: PixiJS
- 状態管理: Zustand

## Code Review Rules

AI と人間のレビュー共通の基準。指摘は `{絵文字} 結論を一行で` → 理由・修正案 の形式で、重要度の絵文字を先頭に付ける。

| 絵文字           | 分類            | 基準                 |
| ---------------- | --------------- | -------------------- |
| :rotating_light: | **P0 必須対応** | マージ前に修正必須   |
| :hammer:         | **P1 必須対応** | 明確な誤り・規約違反 |
| :wrench:         | **P2 推奨対応** | 強く推奨             |

### P0 (セキュリティ・破壊)

- 機密情報のコミット: `.env`・credentials・鍵・ハードコードされた API キー
- 既存データ・履歴の破壊的変更 (force push 相当の操作)

### P1 (明確な誤り・規約違反)

- ロジックエラー
- このファイルの「soft/ の決まりごと」への違反 (自動生成ファイルの手編集、`vite` からの直接 import など)
- 正となる場所との重複記述 (**この PR が新たに追加した重複に限る**)

### P2 (推奨)

- 責務過多のファイル (分割を提案)
- 新規ロジックへのテスト欠落

### レビューで指摘しないこと (停止条件)

- スタイル・言い回し・軽微なリファクタ提案 (lint と人間の判断に任せる)
- 肯定・賞賛のみのインラインコメント
- 既存コメントで指摘済みの問題の再投稿
- PR の diff 外に原因がある問題 (既存の不整合・既存の規約違反)
- フォーマット・lint・型の違反 (CI の `vp check` が検出する)

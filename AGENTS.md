# AGENTS.md

## リポジトリ概要

ハックツハッカソン ティラノカップのチームリポジトリ。ハードウェアと連動する Web ゲームを作る。

- `hard/` — ハードウェア側 (ファームウェア・回路など)
- `soft/` — Web アプリ。TanStack Start (React) を Cloudflare Workers にデプロイする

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

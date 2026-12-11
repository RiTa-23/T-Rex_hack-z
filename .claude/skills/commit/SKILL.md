---
name: commit
description: このリポジトリの変更を論理的な単位に分割してコミットするスキル。ユーザーが「commit」「コミット」「/commit」と言ったとき、変更の保存・記録を求めたときに必ず使う。作業用ブランチがなければ (main 上や、マージ済みブランチ上なら) 先にブランチとワークツリーを切る。引数 push でコミット後にプッシュまで行う。例 /commit, /commit push
---

# commit: ブランチ確保 → 論理単位コミット (→ push)

変更を「後から履歴を読む人」が追える単位に分けてコミットする。1 コミット = 1 つの関心事。

## 引数

- なし: コミットのみ
- `push`: コミット後に `git push` (upstream 未設定なら `-u origin <branch>`)

## Step 1: 状態確認 (並列実行)

```bash
git status
git diff && git diff --cached
git log --oneline -5
git branch --show-current && git rev-parse origin/main
```

## Step 2: ブランチの確保

以下のいずれかに当てはまる場合、**コミット前に新しいブランチを切る**:

- 現在のブランチが `main` (デフォルトブランチ)
- 現在のブランチの HEAD が `origin/main` と同一、または既に main へマージ済み
  (= このブランチでの作業は完了しており、新しい変更は別の作業単位)

新しい作業は [CLAUDE.md](../../../CLAUDE.md) の「作業の流れ」どおりワークツリーで始める:

```bash
git fetch origin
git worktree add .claude/worktrees/<topic> -b <prefix>/<topic> origin/main
```

prefix は変更内容から選ぶ: `docs/` (ドキュメント)、`feat/` (機能)、`fix/` (修正)、`chore/` (設定・ツール類)。
topic は変更の主題を短い英語ケバブケースで。既に作業途中のフィーチャーブランチ上なら、そのまま使う。

main のチェックアウトに未コミットの変更を作ってしまっていた場合は、ワークツリーを作らず
その場で `git switch -c <prefix>/<topic>` してよい (変更を運び直すより安全)。

## Step 3: 変更を論理単位に分割

変更ファイルを**関心事ごとにグループ化**し、グループ単位で `git add <files>` → commit を繰り返す。
分割の目安:

- 責務が違うものは分ける (例: 機能追加と、ツール・スキル追加は別コミット)
- 一緒に読まないと意味が通らないものは分けない (例: ルートの追加と、それに伴う `routeTree.gen.ts` の更新)
- 依存の向きを考えて順序を決める (土台を作るコミット → それを使うコミット)

注意:

- 機密ファイル (.env、credentials、鍵) は**絶対にステージしない**。見つけたら警告する
- ビルド成果物・一時ファイルはステージしない

## Step 4: コミットメッセージ

- 1 行目: `docs:` `feat:` `fix:` `chore:` などの型プレフィックス + 日本語の要約
- 「何を」より「なぜ」。本文が必要なときだけ空行を挟んで追加
- 末尾にハーネスが指定する Co-Authored-By フッターを付ける
- メッセージは HEREDOC で渡す:

```bash
git commit -m "$(cat <<'EOF'
feat: /play ページを追加

Co-Authored-By: Claude <noreply@anthropic.com>
EOF
)"
```

## Step 5: push (引数がある場合のみ)

```bash
git push            # upstream 設定済み
git push -u origin "$(git branch --show-current)"   # 未設定
```

## Step 6: 報告

作成したブランチ名とワークツリーのパス (切った場合)、各コミットのハッシュと要約、push 結果を簡潔に報告する。

## 禁止事項

- `--no-verify` / `--no-gpg-sign` / main への force push はしない
- pre-commit フック失敗時は原因を直して**新しいコミット**を作る (--amend しない)
- 頼まれていないリファクタリングや無関係ファイルの混入はしない

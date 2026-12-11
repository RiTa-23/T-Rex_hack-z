---
name: merge
description: PR を Squash merge し、ブランチとワークツリーを片付けるスキル。ユーザーが「マージして」「merge」「/merge」「入れちゃって」と言ったとき、PR のマージを頼まれたときに必ず使う。マージ方法は Squash 固定。
argument-hint: "[PR番号]"
---

# merge: Squash merge → 片付け

PR を Squash merge して、リモートブランチ・ローカルブランチ・ワークツリーを片付ける。

**このスキルはユーザーがマージを明示的に指示したときだけ実行する。** 「PR を準備して」「マージできる状態にして」
「CI を見ておいて」はマージの指示ではない。その場合は状態を整えて報告し、指示を待つ。

## Step 1: PR 特定と状態確認

引数に PR 番号があればそれを使う。なければ現在ブランチの PR を使う。

```bash
gh pr view <PR番号> -R RiTa-23/T-Rex_hack-z \
  --json number,title,state,isDraft,mergeable,headRefName,headRefOid,statusCheckRollup,reviewDecision
```

次のどれかに当てはまればマージせず、状況を報告して終了する:

- `state` が `OPEN` でない / `isDraft` が true (ドラフトを勝手に解除しない)
- `mergeable` が `CONFLICTING` (main を取り込んで解消する。force push はしない)
- CI が失敗している (ログを読んで原因を直す。通すためだけの再実行はしない)
- `reviewDecision` が `CHANGES_REQUESTED`、または未対応の必須指摘 (P0 / P1) が残っている
  ([fix-review スキル](../fix-review/SKILL.md) の `--list` で確認)

CI がまだ走っている場合は終わるまで待ってから判定する:

```bash
gh pr checks <PR番号> -R RiTa-23/T-Rex_hack-z --watch
```

CI は `soft/` を触った PR でしか起動しない。チェックが 1 件も付いていない PR は、それだけではマージを止めない。

## Step 2: Squash merge

```bash
gh pr merge <PR番号> -R RiTa-23/T-Rex_hack-z --squash \
  --match-head-commit <headRefOid> \
  --subject "<PR タイトル> (#<PR番号>)" \
  --body "<本文>"
```

- **`--subject` と `--body` は必ず明示する。** 省略するとリポジトリの既定値が使われ、コミットが 1 つの PR では
  PR タイトルではなくそのコミットの 1 行目が題になり、本文には全コミットのメッセージが連結される
- 題は PR タイトル (型プレフィックス + 日本語) + ` (#N)`。PR タイトルが規約どおりでなければ、
  先に `gh pr edit <PR番号> --title` で直す
- 本文は空にする (経緯は PR に残っている)。PR のコミットに `Co-Authored-By:` フッターがあれば、
  そのフッターだけを本文に残す
- `--match-head-commit` は、Step 1 の確認後に誰かが push していたらマージを止めるため
- `--delete-branch` は付けない。ローカルブランチがワークツリーで checkout 中だと削除に失敗するため、
  ブランチは Step 3 で消す

マージ後に `gh pr view <PR番号> --json state,mergeCommit` で `MERGED` になったことを確認してから Step 3 へ進む。

## Step 3: 片付け

**メインのチェックアウト (リポジトリのルート) で実行する。** ワークツリーの中にいる場合、消した時点で
作業ディレクトリが無くなるので、先にルートへ移動する。

消す前に確認する。1 つでも外れたら**何も消さず**に、見つけた内容を報告する:

```bash
git rev-parse <種類>/<名前>                              # Step 1 の headRefOid と一致すること
git -C .claude/worktrees/<名前> status --porcelain       # 空であること
```

- 1 つ目が一致しない = PR に入らなかったコミットがローカルにある
- 2 つ目が空でない = 未コミットの変更や未追跡ファイルがある (ワークツリーごと消える)

確認が取れたら片付ける:

```bash
git worktree remove .claude/worktrees/<名前>             # --force は付けない
git branch -D <種類>/<名前>
git ls-remote --exit-code --heads origin <種類>/<名前> && git push origin --delete <種類>/<名前>
git fetch --prune
git pull --ff-only
```

- Squash merge ではブランチのコミットが main に現れず、`git branch -d` は必ず拒否する。上の確認が
  `-D` を使ってよい根拠になる
- `git pull --ff-only` が失敗したら、ローカルの main が分岐している。マージやリセットで合わせず、報告する
- 自分が作っていないワークツリーやブランチは消さない

## Step 4: 報告

マージした PR の番号とタイトル、main の新しいコミットハッシュ、片付けたブランチとワークツリーを報告する。
片付けを途中で止めた場合は、残っているもの (ワークツリーのパス・ブランチ名) と理由を必ず書く。
`.claude/worktrees/` は ignore 対象で `git status` に出ないため、書かないと残骸に気付けない。

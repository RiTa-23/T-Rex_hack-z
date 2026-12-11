---
name: merge
description: PR を Squash merge し、ブランチとワークツリーを片付けるスキル。ユーザーが「マージして」「merge」「/merge」「入れちゃって」と言ったとき、PR のマージを頼まれたときに必ず使う。マージ方法は Squash 固定。
argument-hint: "[PR番号]"
---

# merge: Squash merge → 片付け

PR を Squash merge して、リモートブランチ・ローカルブランチ・ワークツリーを片付ける。
**このスキルはユーザーがマージを指示したときだけ実行する。** PR を作った流れで勝手にマージしない。

## Step 1: PR 特定と状態確認

引数に PR 番号があればそれを使う。なければ現在ブランチの PR を使う。

```bash
gh pr view <PR番号> -R RiTa-23/T-Rex_hack-z \
  --json number,title,state,isDraft,mergeable,headRefName,headRefOid,statusCheckRollup,reviewDecision
```

次のどれかに当てはまればマージせず、状況を報告して終了する:

- `state` が `OPEN` でない / `isDraft` が true
- `mergeable` が `CONFLICTING` (main を取り込んで解消する。force push はしない)
- CI が失敗している、またはまだ走っている (終わるのを待つか、ユーザーに判断を仰ぐ)
- 未対応の必須指摘 (P0 / P1) が残っている ([fix-review スキル](../fix-review/SKILL.md) の `--list` で確認)

## Step 2: Squash merge

```bash
gh pr merge <PR番号> -R RiTa-23/T-Rex_hack-z --squash --delete-branch \
  --match-head-commit <headRefOid>
```

- `--match-head-commit` は、確認した後に誰かが push していたらマージを止めるため
- Squash のコミットメッセージは PR のタイトルになる。型プレフィックス + 日本語になっているか
  マージ前に確認し、なっていなければ `gh pr edit <PR番号> --title` で直す

## Step 3: 片付け

メインのチェックアウト (リポジトリのルート) で実行する。

```bash
git worktree remove .claude/worktrees/<名前>
git branch -D <種類>/<名前>
git pull --ff-only
```

- `git worktree remove` が未コミットの変更で失敗したら、**`--force` を付けず**に中身を確認して報告する
  (消し忘れか、マージに入らなかった作業のサイン)
- Squash merge ではブランチが「マージ済み」と判定されないので、ブランチ削除は `-D` を使う。
  消す前に、そのブランチのコミットがすべて PR に含まれていたことを確認する
- 自分が作っていないワークツリーやブランチは消さない

## Step 4: 報告

マージした PR の番号とタイトル、main の新しいコミットハッシュ、片付けたブランチとワークツリーを報告する。

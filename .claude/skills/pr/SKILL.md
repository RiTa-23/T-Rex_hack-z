---
name: pr
description: 現在のブランチから main への Pull Request を作成するスキル。ユーザーが「PR 作って」「プルリク」「/pr」と言ったとき、レビュー依頼・マージ準備を求めたときに必ず使う。分岐元からのコミットを分析して PR テンプレートを埋める。未コミットの変更しかない場合は先に commit スキル (/commit push) を実行してから PR を作る。
---

# pr: コミット分析 → テンプレートで PR 作成

現在のブランチの変更内容を分析し、`.github/PULL_REQUEST_TEMPLATE.md` に沿った本文で
`RiTa-23/T-Rex_hack-z` の main への PR を作成する。

## Step 1: 前提確認 (並列実行)

```bash
gh auth status
git branch --show-current
git fetch origin main --quiet && git log --oneline origin/main..HEAD
git status -s
```

## Step 2: コミットの確保

- `origin/main..HEAD` に**コミットがない**のに作業ツリーに変更がある → **commit スキル**を
  `push` 引数付きで実行してから続行する ([../commit/SKILL.md](../commit/SKILL.md))
- コミットも変更もない → PR にする内容がないことを報告して終了
- 現在のブランチが main → PR は作れない。commit スキルのブランチ確保手順に従う

## Step 3: 確認

`soft/` に変更がある場合、PR を作る前に `soft/` で通す:

```bash
vp check
vp build
```

落ちたら直してコミットしてから続行する。CI も同じものを回す。

## Step 4: 変更の分析

PR 本文の材料を集める:

```bash
git log origin/main..HEAD --format='%h %s%n%b'   # コミットと本文
git diff origin/main...HEAD --stat                # 変更ファイル一覧
```

コミットメッセージだけでなく diff の中身も踏まえ、「なぜこの変更をするのか」を 1〜3 文で要約する。
関連する Issue 番号 (#N) があれば拾い、**この PR がその Issue の作業を完了させるか**
(マージすれば Issue を閉じてよいか) を判定する。

## Step 5: push の確認

未 push のコミットがあれば push する:

```bash
git push -u origin "$(git branch --show-current)"
```

## Step 6: PR 作成

[.github/PULL_REQUEST_TEMPLATE.md](../../../.github/PULL_REQUEST_TEMPLATE.md) を読み、
各セクションを Step 4 の分析結果で埋めて body ファイルを作る。

- タイトル: コミットと同じ型プレフィックス + 日本語要約 (変更全体を 1 行で)。
  **Squash merge でこのタイトルが main のコミットメッセージになる**
- 動作確認のチェックリストは、実際に確認したものだけ `[x]` にする
- **関連 Issue 欄**: PR がその Issue の作業を完了させるなら `Closes #N` と書く
  (マージ時に Issue が自動クローズされる)。参照のみは `#N`
- 本文末尾に `🤖 Generated with [Claude Code](https://claude.com/claude-code)` を付ける

```bash
gh pr create -R RiTa-23/T-Rex_hack-z --base main \
  --title "<タイトル>" --body-file <body ファイル>
```

body ファイルはリポジトリの外 (一時ディレクトリ) に作る。ドラフトを求められたら `--draft` を付ける。

## Step 7: 報告

PR の URL とタイトル、含まれるコミット数、CI の状態を報告する。
マージは [merge スキル](../merge/SKILL.md) で、ユーザーの OK をもらってから行う。

## 注意

- **CI が 1 本も動かないときは `gh pr view N --json mergeable` を先に見る。** `CONFLICTING` だと
  GitHub は `pull_request` のワークフローを作らない。`git merge origin/main` で解消すれば発火する
- 既に同ブランチの PR が開いている場合は新規作成せず、その URL を報告する (`gh pr view` で確認)

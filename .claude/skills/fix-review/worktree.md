# fix-review: 作業場の決定表

[SKILL.md](SKILL.md) Step 4〜9 で使う「どこで修正するか・どう push するか・後片付けするか」の
対応表。作業場は状態で決まり、push コマンド(Step 7)と後片付け(Step 9)は選んだ行に従う。
分岐をここに一元化することで、Step 7・Step 9 に分岐の写しが散って食い違うことを防ぐ。

前提: fork PR は Step 4 冒頭のガードで停止済み。`$BRANCH` = PR の headRefName、
`$WT_DIR` = `<メインチェックアウトのルート>/.claude/worktrees/fix-review-pr<PR番号>`。

**行は上から順に評価せず、まず `$WT_DIR` の残骸(行 5・6)を先に処理してから行 1〜4 を判定する。**
行 2・4・8 の detached は `$WT_DIR` が空いていることが前提のため、残骸を片付ける(または
行 6 として流用する)前に detached を作ろうとすると `already exists` で失敗する。
行 8・9 は状態行ではなく、**pull 失敗時に選んだ行を上書きする事後イベント**(例: 行 6 で
ブランチ上の残骸を流用 → pull 失敗 → 行 9 へ遷移)。

**「後片付け」列の `remove` は、いずれも Step 7 の push 確認(`git log -1 origin/$BRANCH` に
自分のコミットが載っている)が取れた場合にのみ実行する。** 取れていない回は削除せず作業場を残す
(detached 経路のコミットは作業場の HEAD からしか辿れず、remove すると reflog ごと消えて
復旧できないため)。

| # | 状態 | 作業場 | push(Step 7) | 後片付け(Step 9) |
| --- | --- | --- | --- | --- |
| 1 | 現在ブランチ = `$BRANCH` かつ `git status --porcelain` が空 | その場(現在の作業ツリー) | `git push origin "$BRANCH"` | 何もしない |
| 2 | 現在ブランチ = `$BRANCH` だが未コミット変更あり | detached(下記) | `git push origin HEAD:"$BRANCH"` | remove + 追従案内 A |
| 3 | 別ワークツリーが `$BRANCH` を保持し、そこの `git status --porcelain` が空**かつ `git -C <そのワークツリー> rev-list --count "origin/$BRANCH..HEAD"` が 0**(未 push のコミットが無い) | その既存ワークツリー | `git push origin "$BRANCH"` | 何もしない(他人の作業場を消さない) |
| 4 | 別ワークツリーが `$BRANCH` を保持し、**未コミット変更があるか未 push のコミットがある**(他人・別セッションの作業中。未 push コミットを一緒に push したり rebase で書き換えたりしないため) | detached(下記) | `git push origin HEAD:"$BRANCH"` | remove + 追従案内(行 6 と同じく `git rev-list --count "origin/$BRANCH..$BRANCH"` が 0 なら A、1 以上なら B) |
| 5 | `$WT_DIR` に前回の残骸があり、未コミット変更なし | まず `git -C "$WT_DIR" rev-list --count "origin/$BRANCH..HEAD"` で未 push のコミットを数える。**0 でなければ削除せず**、行 9 と同じく報告して人間の判断を仰ぐ(Step 7 で push を諦めた回の残骸。detached だと remove で reflog ごと消えて復旧できない)。0 なら `git worktree remove "$WT_DIR"` で `$WT_DIR` を空けるところまで(ここでは add しない。`--force` は判定を誤ったときに未コミット変更を無言で消すので付けない) | 決めた行に従う | 決めた行に従う |
| 6 | `$WT_DIR` に前回の残骸があり、未コミット変更あり(前回の中断分) | 残骸を続きの作業場として使う(add しない。`--force` 削除は中断分を無言で消す)。**着手前に `git -C "$WT_DIR" diff` で中断分の内容を確認し、今回の指摘のスコープ外・検証に失敗した編集は `git -C "$WT_DIR" checkout -- <path>` で捨ててから始める(未追跡の新規ファイルは `checkout --` では消えないため `git -C "$WT_DIR" clean -fd -- <path>` で削除する)**(そのままコミットすると Step 5「指摘のスコープ内に限定する」に反する)。あわせて `git -C "$WT_DIR" symbolic-ref -q HEAD` で HEAD を確認し、 `git -C "$WT_DIR" rev-list --count "HEAD..origin/$BRANCH"` で origin からの遅れを測る。**0 でなければ残骸のベースが古い**(前回の中断後に `$BRANCH` へ push が入った)ので修正に進まず、行 9 と同じく報告して人間の判断を仰ぐ | ブランチ上なら `git push origin "$BRANCH"`、detached なら `git push origin HEAD:"$BRANCH"`(この場合 `git pull --ff-only` もしない) | 何もしない(detached だった場合は追従案内も出す。`git rev-list --count "origin/$BRANCH..$BRANCH"` が 0 なら A、1 以上なら B。ローカル `$BRANCH` が存在しなければ案内不要) |
| 7 | 上記のどれでもない(通常) | `git worktree add "$WT_DIR" "$BRANCH"` | `git push origin "$BRANCH"` | remove |
| 8 | `git pull --ff-only` が non-fast-forward で失敗し、作業場がこのスキル作成のワークツリーで**未コミット変更なし** | remove して detached(下記)で作り直す | `git push origin HEAD:"$BRANCH"` | remove + 追従案内 B |
| 9 | 同じ失敗だが、作業場がその場修正・既存ワークツリー流用・**行 6 の残骸(未コミット変更あり)** | 触らない(修正に進まない。行 6 の残骸を remove すると `--force` が必要になり中断分が失われる) | push しない | ローカルが分岐している旨を報告し人間の判断を仰ぐ |

## detached ワークツリーの作り方

```bash
git worktree add --detach "$WT_DIR" "origin/$BRANCH"
```

- `origin/$BRANCH` 起点なので後述の `git pull --ff-only` は不要
- ブランチを占有しないため、checkout 中のブランチと衝突しない

## pull の規定

detached 以外の作業場では、修正を始める前に `git pull --ff-only` で origin に追従する
(レビュー後の追いコミット反映)。non-fast-forward で失敗したら行 8 / 9 に従い、
**そのまま修正に進まない**。古い履歴の上にコミットすると push が拒否され、
force push(CLAUDE.md P0「force push 相当の操作」)への誘因になる。

## push 後の確認

どの行でも、push 後は `git log -1 origin/$BRANCH` で自分のコミットが載ったことを確認してから
Step 8(Resolve)へ進む。detached 経路で `git push origin "$BRANCH"` を使うと、手元の古い
`$BRANCH` を押すだけの "Everything up-to-date"(exit 0)になり、修正が届かないまま
スレッドが Resolve されてしまう。

## 追従案内(Step 10 の報告に含める)

detached 経路で push した場合、ユーザーの作業ツリーのローカル `$BRANCH` は origin に
追従していないまま残る。どの行を通ったかで案内を分ける:

- **A(行 2、および行 4・6 で分岐していない場合)**: ローカル `$BRANCH` は origin より**遅れている**だけなので
  `git pull --ff-only` で追従できる。実行するのは `$BRANCH` を checkout しているツリー
  (行 2 ならユーザーの作業ツリー、行 4 なら `$BRANCH` を保持している別ワークツリー)
  (未コミット変更と同じファイルを直した場合は競合しうる)
- **B(行 8、および行 4・6 で分岐している場合)**: ローカル `$BRANCH` は origin と**分岐している**ため `git pull --ff-only` は
  再び失敗する。捨ててよい差分かユーザーに確認したうえで `git branch -f "$BRANCH" "origin/$BRANCH"`
  (そのブランチを checkout 中のワークツリーがあればそちらで `git reset --hard "origin/$BRANCH"`)を
  案内する。放置すると次回実行でも同じ non-fast-forward に落ちる

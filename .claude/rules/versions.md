# 依存バージョンの決め方

1. **必ず最新安定版を調べてから決める。** 依存パッケージ・GitHub Actions・ツールチェーンのバージョンは、
   モデル知識のデフォルト値をそのまま書かない。決める前にレジストリ / web で最新を確認する。
   - npm: `vp info <pkg> version` (ピア依存の互換も `vp info <pkg> peerDependencies` で確認)
   - GitHub Actions: `gh api repos/<owner>/<repo>/releases/latest --jq .tag_name`
2. **手元のランタイムに合わせて依存を古くしない。** ランタイム側を上げる
   (Node と pnpm は `vp` がプロジェクトの指定に従って自動取得する)。
3. **ランタイム・ツールが手元になければ、ユーザーにインストールを促す。** 勝手に古いバージョンへ
   ダウングレードして回避しない。

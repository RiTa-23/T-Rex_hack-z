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

## 曲を選ぶ

`/` が曲を選ぶ画面。楽器を叩いて選ぶ。太鼓で左の曲へ、トライアングルで右の曲へ動き、ハンドベルで決める。
決めると「これで あそぶ?」と聞くので、もう一度ハンドベルで始まり、カスタネットで選び直しに戻る。
キーボードの ← → Enter Escape と、クリックでも選べる。始めると `/play?song=<曲の id>` に進む。

`/play` を曲を指定せずに開くと、シャイニングスターになる。曲と譜面は `src/score/` にある。

## 会場からの応援

観客は `/play` の左に出ている QR をスマホで読み取り、`/cheer` を開いて振る。`/play` の右上に、参加人数、応援のゲージ、1 人 1 つの丸が出る。曲のテンポに合わせて振れている人は、丸が光り、草原にペンライトが現れる。

ゲージは、テンポに合わせて振れている人が多いほど速くたまる。5 人なら 20 秒、10 人以上なら 10 秒で満タンになる。満タンになると 10 秒間「おうえんパワー!」が出て、チームの得点の増え方が 2 倍になる。

`/play` と `/cheer` は、何も指定しなければ同じ部屋に入る。開発中はほかの人の画面と混ざらないように部屋を分ける。

- `/play?room=<名前>` と `/cheer?room=<名前>` を、同じ名前で開く
- 名前に使えるのは半角の英数字と `_` と `-` で、32 文字まで

スマホのセンサーは HTTPS か localhost でしか使えない。センサーが使えなければ、タップでの応援に切り替わる。

## デプロイ

本番の URL は https://t-rex-hack-z.rita-tifrt.workers.dev 。`soft/` の変更が `main` に入ると、CI の検査とビルドが通ったあとに自動でデプロイされる。

デプロイには GitHub の Secrets に登録した `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID` を使う。

## ディレクトリ

- `src/routes/` — 画面 (ファイルベースルーティング)
- `src/server.ts` — Workers の入口。応援の通信を Durable Object に渡し、それ以外は画面を返す
- `wrangler.jsonc` — Cloudflare Workers の設定

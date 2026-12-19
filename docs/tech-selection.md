# 技術選定の理由: TanStack Start

`soft/` の Web アプリは TanStack Start (React) で作り、Cloudflare Workers に 1 つの Worker として置いている。
ここでは、なぜ TanStack Start を選んだのかと、検討したほかの選択肢をまとめる。

## 前提: 何を作っているか

- 楽器 (ハードウェア) を叩いて遊ぶリズムゲーム。ゲーム画面の描画はほぼ PixiJS の canvas で、React は画面の外枠と画面遷移を受け持つ
- 画面は 4 つ: 曲を選ぶ `/`、遊ぶ `/play`、じぶんの曲 `/mine`、観客のスマホの応援 `/cheer`
- 観客のスマホとゲーム画面は WebSocket でつながる。部屋ごとの状態は Durable Object (`src/cheer/room.ts`) が持つ
- 部屋・曲・超音波モードといった状態を URL のクエリ (`?room=` `?song=` `?ultrasonic=`) に載せ、QR で共有する
- ハッカソンなので、少人数・短期間で作りきる

## 選んだ理由

### 1. 画面と応援サーバーを 1 つの Worker にまとめられる

TanStack Start は `@cloudflare/vite-plugin` と組み合わせると、ビルド結果がそのまま Workers で動く。
入口の `src/server.ts` で、応援の通信 (`/parties/...`) は Durable Object に、それ以外は TanStack Start に渡しているだけで済んでいる。

```ts
export default {
  async fetch(request, env) {
    return (await routePartykitRequest(request, env)) ?? handler.fetch(request);
  },
};
```

フロントとリアルタイム通信のサーバーを別々にデプロイせずに済むので、URL は 1 つ、デプロイも `wrangler deploy` 1 回、CORS も気にしなくてよい。
開発中も `vp dev` 1 つで画面も Durable Object も Workers ランタイム (workerd) 上で動き、本番との差が小さい。

### 2. URL のクエリを型付きで扱える

このアプリは状態の多くを URL に持たせている。QR に入れるため、読み込み直しても部屋が変わらないようにするためである。
TanStack Router の `validateSearch` でクエリを読み取って型を付け、`beforeLoad` で「部屋がなければ作って URL に入れる」といった処理を画面の描画より前に書ける (`src/routes/play.tsx`)。

```ts
validateSearch: (search) => ({ ...readRoom(search), ...readSong(search), ...readUltrasonic(search) }),
beforeLoad: ({ search }) => {
  if (!search.room) throw redirect({ to: "/play", search: { ...search, room: createRoomName() }, replace: true });
  return { room: search.room };
},
```

`navigate({ to: "/play", search: { song } })` のような遷移も、ルートやクエリの名前を間違えると型エラーになる。
曲を選ぶ画面と `/play` のあいだで `?ultrasonic=` を引き継ぐ、といった細かい受け渡しを安全に書ける。

### 3. ファイルベースルーティングで迷わない

`src/routes/play.tsx` が `/play` になる。ルートの一覧 (`src/routeTree.gen.ts`) は自動生成される。
画面を足すときに書く場所が決まっていて、AI エージェントを含めて複数人で並行して作業しても衝突しにくい。

### 4. Vite の上で動く

TanStack Start は Vite のプラグイン (`tanstackStart()`) として入る。
そのため、ツールチェーンの Vite+ (`vp`) で開発サーバー・ビルド・lint・型チェック・テストをまとめて回せる。
PixiJS・Tone.js・Web Worker (曲の解析) ・Tailwind CSS など、使いたいものも Vite の作法でそのまま入る。

### 5. React で書ける

チームが慣れている React のまま書ける。新しいフレームワークを覚える時間をゲームづくりに回せる。

### 6. 必要なら SSR やサーバー関数も使える

いまはほとんどの画面がブラウザ側で動いているが、TanStack Start は SSR と `createServerFn` (サーバー関数) を持っている。
ランキングの保存やスコアの記録などサーバー側の処理が要るようになっても、同じプロジェクトの中で足せる。

## 検討したほかの選択肢

| 選択肢 | 採用しなかった理由 |
| --- | --- |
| Next.js | Workers で動かすには OpenNext などの変換が要り、設定と制約が増える。Vercel 前提の機能が多く、Durable Object を同じ Worker に同居させる構成も取りにくい |
| React Router v7 (旧 Remix) | Workers に載せられ、有力だった。ただクエリの型付け (`validateSearch` 相当) は TanStack Router のほうが手厚く、URL に状態を持たせるこのアプリに合う |
| Vite + React の SPA + Hono | 構成としては軽い。ただルーティング・クエリの検証・Workers への配信を自分で組み合わせることになり、決めることが増える |
| Astro | 読ませるページ向け。ゲームのように画面の中がほぼ JS で動くアプリでは利点が少ない |

## 気をつけていること

- TanStack Start は比較的新しく、バージョンアップで API が変わることがある。依存のバージョンは [.claude/rules/versions.md](../.claude/rules/versions.md) に従って上げる
- ゲームの描画は PixiJS に寄せる方針 ([architecture.md](architecture.md))。React の再描画をゲームループに持ち込まない
- テストは Node で走らせるので、`vite.config.ts` でテストのときだけ Cloudflare のプラグインを外している

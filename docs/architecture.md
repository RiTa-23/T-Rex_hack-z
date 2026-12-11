# React vs PixiJS
基本的にFull PixiJSを推奨する。
主な論拠は次の2つ。
- ライフサイクルが1つでシンプル
- 選択に迷わない

混ぜるとライフサイクルや接続が複雑になる。そもそも2つ存在しえるという状態がよくない。また、それを考慮して今回はこの要件だから～とかやってるのが無駄。どっちでも基本動くので、ゲーム制作にベターなキャンバスベース1つで統一するのが推奨。

あくまで推奨なので、やりたいようにやりましょう。

# Module
主に以下のModuleに分けて開発する
- Input
  - 入力を記録する部分
- Timeline
  - 時間を持つ状態の一覧
- Renderer
  - 描画その他アウトプット。描画の制御は持ってもいい。
- Clock
  - ゲーム内のグローバル時間
- Controller
  - 主に制御部分+その他困ったらココに入れる

基本的にこれらは不可侵で、単体で動作する。
Input→Timelineは依存するほか、Controllerは各Moduleの間をよしなに取り持つ。

```mermaid
flowchart LR
  subgraph Controller["Controller (制御 + その他)"]
    direction LR
    Input["Input<br/>入力を記録する"]
    Timeline["Timeline<br/>時間を持つ状態の一覧"]
    Renderer["Renderer<br/>描画"]
    Clock["Clock<br/>グローバル時間"]
    Input -->Timeline
  end
```

## 時間
時刻と長さの単位は**ミリ秒**で統一する。Timeline の `time` も、譜面も、Clock もミリ秒。
ブラウザ (`performance.now()`、入力イベントの `timeStamp`) も PixiJS の ticker もミリ秒なので、そのまま使える。
秒で受け取るもの (Web Audio / Tone.js) には、渡す場所で秒に直す。整数には丸めない。

### Clock
```ts
type Clock = {
  // Clock を作ってからの経過ミリ秒。
  elapsed: () => number;
};

// now はミリ秒を返す元の時計。既定は performance.now()。
function createClock(now?: () => number): Clock;
```

ゲーム内のグローバル時間。ほかの Module には依存しない。Controller が 1 つだけ作る。作った瞬間が 0 で、止まらず進み続ける。

- 差分を積算しない
  - 毎フレームの `deltaMS` を足し込まず、「元の時計の今 − 作った時点」の引き算で毎回求める。フレームが落ちてもタブが裏に回っても、次に読めば正しい値に戻る。
- 1 フレームに 1 回だけ読む
  - Controller が ticker で読んで、その値を使う側に渡す。各所がそれぞれ読むと、同じフレームの中で時刻がずれる。
- 曲の開始とは一致させない
  - グローバル時間の 0 に意味は持たせない。曲の開始はグローバル時間の上の 1 点として別に持つ。
- 元の時計は差し替えられる
  - いまは `performance.now()`。ブラウザで音を鳴らして音とずれるようなら `AudioContext.currentTime` に替える (秒なので、ミリ秒に直して渡す)。

一時停止は持たない。要るようになったら考える。

## Timeline
```ts
interface ITimelineEntry<T> {
  // ミリ秒。
  time: number;
  value: T;
}

// time の昇順に常に並ぶ
class Timeline<T> {
  // 読み出し専用 (map / filter / length などはそのまま使える)。
  get entries(): readonly ITimelineEntry<T>[];
  // 時刻順の位置に差し込む。
  add(entries: ITimelineEntry<T>[] | ITimelineEntry<T>): void;
  // 参照が同じ要素を取り除く。
  remove(entries: ITimelineEntry<T>[] | ITimelineEntry<T>): void;
  // start <= time < end の要素を返す。
  between(start: number, end: number): ITimelineEntry<T>[];
}
```

時間付きの状態。クラスで隠ぺいする。無駄に複雑ではあって悩むところだが、バグが一番出そうなので隠します。
常に昇順になる。コイツ自体の機能は基本拡張しない。外部の関数で便利なことはする。

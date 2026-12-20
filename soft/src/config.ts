// プレイ画面の設定。数値や色を変えたいときは、まずここを見る。
// 座標と大きさはすべて、SCREEN (FullHD) の上での px。時間はミリ秒。
//
// 設定は src/config/ の下に、まとまりごとのファイルで置く。使う側は、ここからまとめて import する。
// 並びは「画面全体 → パート → タイミング → 点数 → 会場の応援 → レーンとノーツと判定 → キャラ → 案内の文字 → リザルト → 応援 → タイトル画面 → 曲を選ぶ画面 → 超音波 → 設定」。
// レーンからキャラまでは画面の上から下の順。案内の文字はそれらの手前に、リザルトはさらに手前に重ねる。
// 応援 (cheer) だけは、プレイ画面ではなくスマホで開く画面 (/cheer) の設定。

export * from "#/config/screen";
export * from "#/config/parts";
export * from "#/config/timing";
export * from "#/config/points";
export * from "#/config/cheer-screen";
export * from "#/config/lane";
export * from "#/config/character";
export * from "#/config/message";
export * from "#/config/result";
export * from "#/config/cheer";
export * from "#/config/swap";
export * from "#/config/title";
export * from "#/config/song-select";
export * from "#/config/ultrasonic";
export * from "#/config/settings";
export * from "#/config/sheet-print";

// 設定のポップアップ。右上の「せってい」で開く。

/**
 * 音の大きさ。0 (消す) から 1 (いちばん大きい) を、つまみの step ごとに選ぶ。端末に覚えておく。
 * 曲・楽器の音・合図の音に掛ける。超音波とスマホの音には掛けない。
 */
export const VOLUME = { default: 1, step: 0.05, storageKey: "volume" } as const;

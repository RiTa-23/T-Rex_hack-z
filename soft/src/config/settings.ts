// 設定のポップアップ。右上の歯車で開く。

/**
 * 音の大きさ。0 (消す) から 1 (いちばん大きい) を、つまみの step ごとに選ぶ。端末に覚えておく。
 * channels は上から順に並べるつまみ。
 * - bgm: 遊ぶときの曲
 * - preview: 曲を選ぶ画面で、選んでいる曲の聞きどころ
 * - se: 楽器の音と、合図の音と、画面を操作したときの音
 * - ultrasonic: ゲーム画面から流す超音波 (ULTRASONIC.volume に掛ける)。下げると届く距離が縮む
 * スマホの音には掛けない。
 */
export const VOLUME = {
  default: 1,
  step: 0.05,
  channels: [
    { id: "bgm", label: "あそぶときの きょく", storageKey: "volume-bgm" },
    { id: "preview", label: "えらぶときの きょく", storageKey: "volume-preview" },
    { id: "se", label: "こうかおん", storageKey: "volume-se" },
    { id: "ultrasonic", label: "ちょうおんぱ", storageKey: "volume-ultrasonic" },
  ],
} as const;

export type VolumeChannel = (typeof VOLUME.channels)[number]["id"];

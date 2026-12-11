import castanets from "./castanets.svg";
import handbell from "./handbell.svg";
import taiko from "./taiko.svg";
import triangle from "./triangle.svg";

// 楽器キャラクターの一覧。絵を差し替えるときはここだけ直せば済むようにする。
export const characters = {
  taiko: { name: "太鼓", image: taiko },
  handbell: { name: "ハンドベル", image: handbell },
  castanets: { name: "カスタネット", image: castanets },
  triangle: { name: "トライアングル", image: triangle },
} as const;

export type CharacterId = keyof typeof characters;

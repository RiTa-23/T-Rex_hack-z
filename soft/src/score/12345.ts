import music from "#/assets/music/12345.mp3";
import { repeat, type Section, type Song } from "#/score/chart";

// 「12345」(音楽: 魔王魂) の、1 回目のサビの終わりまでの譜面。BPM 97.5・4/4 拍子。書き方は src/score/chart.ts。
//
// 区切りは、曲の音を調べて、同じ響きがくり返すところと音の大きさが変わるところで決めた。
// 16 分音符がはねる曲なので、叩くのは 8 分音符のちょうどの位置だけにする。

const sections: Section[] = [
  {
    // バンドが入ってくるところから。曲のファイルは、その 1 小節前の、静かになっていくところから始まる。
    name: "前奏",
    bars: {
      taiko: [
        "x... ....",
        "x... x...",
        "x... x...",
        "x... x.x.",
        "x... x...",
        "x... x.x.",
        "x... x...",
        "x.x. x.x.",
      ],
      handbell: [
        "x... ....",
        "........",
        "x... ....",
        "........",
        "x... ....",
        "........",
        "x... ....",
        "x... x...",
      ],
      castanets: [
        "........",
        "..x. ..x.",
        "..x. ..x.",
        "..x. ..x.",
        "..x. ..x.",
        "..x. ..x.",
        "..x. ..x.",
        "..x. x.x.",
      ],
      triangle: [
        "x... ....",
        ".... ..x.",
        ".... x...",
        ".... ..x.",
        ".... x...",
        ".... ..x.",
        ".... x...",
        "........",
      ],
    },
  },
  {
    name: "A メロ",
    bars: {
      taiko: repeat(2, ["x... x...", "x..x ..x.", "x... x...", "x..x .x.."]),
      handbell: repeat(2, ["x... ....", "x... x...", "x... ....", "x... x..."]),
      castanets: repeat(2, ["..x. ..x.", "..x. ..x.", "..x. ..x.", "..x. .xx."]),
      triangle: repeat(2, ["........", ".... x...", "........", ".... ..x."]),
    },
  },
  {
    // サビへ向けて増えていく。
    name: "B メロ",
    bars: {
      taiko: ["x... ....", "x... x...", "x.x. x.x.", "x.x. xxxx"],
      handbell: ["x... x...", "x... x...", "x... x...", "x.x. x.x."],
      castanets: [".... x...", ".... x...", "..x. ..x.", "........"],
      triangle: ["x... ....", "x... ....", "x... x...", "x... x..."],
    },
  },
  {
    // 全員がいちばん多く叩く。
    name: "サビ",
    bars: {
      taiko: ["x.x. x.x.", "x..x x.x.", "x.x. x.x.", "x..x x.x.", "x.x. x.x.", "x.x. xxxx"],
      handbell: ["x... x...", "x... x.x.", "x... x...", "x... x.x.", "x... x...", "x.x. x..."],
      castanets: ["..x. ..x.", ".xx. ..x.", "..x. ..x.", ".xx. ..x.", "..x. x.x.", "x.x. x.x."],
      triangle: ["x... ....", ".... x...", "x... x...", ".... x.x.", "x... x...", "........"],
    },
  },
  {
    // 次の小節の頭を、全員そろえて叩いて終わる。
    name: "締め",
    bars: {
      taiko: ["x... ...."],
      handbell: ["x... ...."],
      castanets: ["x... ...."],
      triangle: ["x... ...."],
    },
  },
];

export const song12345: Song = {
  id: "12345",
  title: "12345",
  artist: "魔王魂",
  music,
  // 元の曲がシャイニングスターより大きいので、そろえる。
  gain: 0.83,
  bpm: 97.5,
  firstBarMs: 2475,
  sections,
  tone: {
    wave:
      "jhiijihgnkoornprrrqqqrqotrsrsoosrtqsnsqrrrsrrmsqtpsttqsuqstqsickvrtqnmmnmllpvsrw" +
      "wttsqsvrtxxyjosrztuuvxutrwvwtrvtxtursvrqtsvyvqutwtsqwtrsttstturtwwuttqurvxvuvuvu" +
      "vutwwsurtwusvuwswwvuvvxxxuvvswvwtvvutsuqswuwssytwwwuvxwv",
  },
};

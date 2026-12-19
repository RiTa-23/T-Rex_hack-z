import music from "#/assets/music/burning-heart.mp3";
import { repeat, type Section, type Song } from "#/score/chart";

// 「バーニングハート」(音楽: 魔王魂) の、2 回目のテーマの終わりまでの譜面。BPM 142・4/4 拍子。書き方は src/score/chart.ts。
//
// 区切りは、曲の音を調べて、同じ響きがくり返すところと音の大きさが変わるところで決めた。
// テンポが速いので、8 分音符が続くのは区切りの手前のつなぎだけにする。

/** 曲の山場。前半と後半で 2 回くる。 */
const theme: Section = {
  name: "テーマ",
  bars: {
    taiko: [
      ...repeat(3, ["x... x...", "x... x.x.", "x... x...", "x.x. x.x."]),
      "x... x...",
      "x... x.x.",
      "x.x. x.x.",
      "x.x. xxxx",
    ],
    handbell: [
      ...repeat(3, ["x... x...", "x... ....", "x... x...", "x... x..."]),
      "x... x...",
      "x... ....",
      "x... x...",
      "x.x. x...",
    ],
    castanets: [
      ...repeat(3, ["..x. ..x.", "..x. ..x.", "..x. ..x.", "..x. x.x."]),
      "..x. ..x.",
      "..x. ..x.",
      "..x. x.x.",
      "x.x. x.x.",
    ],
    triangle: [
      ...repeat(3, ["x... ....", ".... x...", "x... ....", ".... ..x."]),
      "x... ....",
      ".... x...",
      "x... x...",
      "........",
    ],
  },
};

const sections: Section[] = [
  {
    // 静かな出だし。鐘とトライアングルから入り、太鼓がバンドの入りを呼び込む。
    name: "出だし",
    bars: {
      taiko: ["........", "........", "........", ".... x.x."],
      handbell: ["........", "x... ....", "x... ....", "x... ...."],
      castanets: ["........", "........", "........", "........"],
      triangle: ["........", ".... x...", ".... x...", "........"],
    },
  },
  {
    name: "前奏",
    bars: {
      taiko: ["x... x...", "x... x...", "x... x...", "x.x. x.x."],
      handbell: ["x... ....", "x... ....", "x... ....", "x... ...."],
      castanets: ["..x. ..x.", "..x. ..x.", "..x. ..x.", "........"],
      triangle: ["........", ".... ..x.", "........", ".... x..."],
    },
  },
  theme,
  {
    // 2 小節ずつ同じ形がくり返す、少し落ち着くところ。
    name: "B",
    bars: {
      taiko: [...repeat(3, ["x... ....", "x... x..."]), "x... ....", "x.x. x.x."],
      handbell: [...repeat(3, ["x... x...", "x... ...."]), "x... x...", "x... ...."],
      castanets: [...repeat(3, [".... x...", "..x. ..x."]), ".... x...", "..x. ..x."],
      triangle: [...repeat(3, ["..x. ..x.", "........"]), "..x. ..x.", "x... x..."],
    },
  },
  {
    // いちばん静かなところ。8 小節を 2 回くり返したあと、4 小節でテーマへ向けて盛り上げる。
    name: "C",
    bars: {
      taiko: [
        ...repeat(2, ["x... ....", ".... x...", "x... ....", ".... x..."]),
        ...repeat(2, ["x... ....", ".... x...", "x... x...", "x.x. x..."]),
        "x... x...",
        "x.x. x.x.",
        "x.x. x.x.",
        "x.x. xxxx",
      ],
      handbell: [
        ...repeat(2, ["x... ....", "x... x...", "x... ....", "x... x..."]),
        ...repeat(2, ["x... ....", "x... x...", "x... ....", "x... ...."]),
        "x... ....",
        "x... x...",
        "x.x. x.x.",
        "x... ....",
      ],
      castanets: [
        ...repeat(2, ["..x. ..x.", "........", "..x. ..x.", "........"]),
        ...repeat(2, ["..x. ..x.", "........", "..x. ..x.", "..x. ..x."]),
        "..x. ..x.",
        "..x. ..x.",
        "x.x. x.x.",
        "x.x. x.x.",
      ],
      triangle: [
        ...repeat(2, ["........", "x... ....", "........", "x... x..."]),
        ...repeat(2, ["........", "x... ....", "........", ".... ..x."]),
        "x... ....",
        "x... ....",
        "x... x...",
        "x.x. x.x.",
      ],
    },
  },
  theme,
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

export const burningHeart: Song = {
  id: "burning-heart",
  title: "バーニングハート",
  artist: "魔王魂",
  music,
  // 元の曲がシャイニングスターより少し大きいので、そろえる。
  gain: 0.92,
  bpm: 142,
  firstBarMs: 885,
  sections,
  tone: {
    wave:
      "hgghhghffjjlhfggklikljklhhjjlkjmvounwmtlumsjtkumumtirhrhshsltrwrtnwoxnwkynwmvmvr" +
      "vnxlyounyownwpupxqwnwmvmwnxqxoupxpwlxnwmwpxoxnuqupvnwoxnxmtltlvqxowownuqyovpyots" +
      "xnvlypwnynuowmsqyovmwnwnwovovrrdunrltltmtltktmtqukrktkumsjsjtluqtmrlsltltntlskuo" +
      "tkrjtksltksjuouoolqosgqmskrlplqlqmqltmsjriqjqjonrlsnqlrlskpltolkrnsitlrirlrjtmsh" +
      "pornspqhtlrjrmslqjomrjskpkphqiomrlsnthtlrlomumoiumqlrkrntmrotorfqotmsmrnsltpnjro" +
      "rlqmuksktprtttvxwnxoynwkwnymxlsrvowmxnvnxovmxqsqwpwmxmulzmxpwotqypukxnvnwmwmymtq" +
      "xpunymwnvmwmxmtqxpvpxnvpwnvpyorsvovkwqvnwowovntnxpwnymuovnvnwqrdumrktkul",
  },
};

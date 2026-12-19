import musicShort from "#/assets/music/shining-star-short.mp3";
import music from "#/assets/music/shining-star.mp3";
import { repeat, type Section, type Song } from "#/score/chart";

// 「シャイニングスター」(音楽: 魔王魂) の 1 番の譜面。BPM 158・4/4 拍子。書き方は src/score/chart.ts。

const sections: Section[] = [
  {
    // 静かな出だし。鐘とトライアングルから入り、太鼓がバンドの入りを呼び込む。
    name: "出だし",
    bars: {
      taiko: ["........", "........", "........", ".... x.xx"],
      handbell: ["........", "x... ....", "x... ....", "x... x..."],
      castanets: ["........", "........", "........", "........"],
      triangle: ["........", ".... x...", ".... x...", "........"],
    },
  },
  {
    name: "前奏",
    bars: {
      taiko: [...repeat(3, ["x... x...", "x... x.x."]), "x... x...", "x.x. xxx."],
      handbell: [...repeat(3, ["x... ....", "x... x..."]), "x... ....", "x... ...."],
      castanets: [...repeat(7, ["..x. ..x."]), "..x. x.x."],
      triangle: [...repeat(3, ["........", ".... ..x."]), "........", ".... x..."],
    },
  },
  {
    // 歌の邪魔をしないよう、太鼓とカスタネットで拍を刻む。
    name: "A メロ",
    bars: {
      taiko: [
        ...repeat(3, ["x... x...", "x..x x...", "x... x...", "x..x x.x."]),
        "x... x...",
        "x..x x...",
        "x... x...",
        "x.x. x.xx",
      ],
      handbell: [
        ...repeat(3, ["x... ....", "........", "x... ....", "x... x..."]),
        "x... ....",
        "x... ....",
        "x... x...",
        "x... ....",
      ],
      castanets: [
        ...repeat(3, ["..x. ..x.", "..x. ..x.", "..x. ..x.", "..x. .xx."]),
        "..x. ..x.",
        "..x. .xx.",
        "..x. ..x.",
        "..x. xxx.",
      ],
      triangle: [
        ...repeat(3, ["........", ".... x...", "........", ".... ..x."]),
        "........",
        ".... x...",
        "........",
        "x... ....",
      ],
    },
  },
  {
    // いったん静かになり、後半でサビへ向けて増えていく。
    name: "B メロ",
    bars: {
      taiko: [
        "x... ....",
        "x... ....",
        "x... ....",
        "x... x...",
        "x... x...",
        "x... x...",
        "x.x. x.x.",
        "x.x. xxxx",
      ],
      handbell: [
        "x... x...",
        "x... ....",
        "x... x...",
        "x... ....",
        "x... x...",
        "x... x...",
        "x.x. x...",
        "x... x...",
      ],
      castanets: [
        ".... x...",
        ".... x...",
        ".... x...",
        "..x. ..x.",
        "..x. ..x.",
        "..x. ..x.",
        "..x. ..x.",
        "x.x. x.x.",
      ],
      triangle: [
        "..x. ..x.",
        ".... ..x.",
        "..x. ..x.",
        ".... ..x.",
        "........",
        ".... ..x.",
        ".... x.x.",
        "x... x...",
      ],
    },
  },
  {
    // 全員がいちばん多く叩く。
    name: "サビ",
    bars: {
      taiko: [
        ...repeat(2, ["x..x x.x.", "x... x.x.", "x..x x.x.", "x.x. x.xx"]),
        ...repeat(2, ["x.x. x.x.", "x..x x.x.", "x.x. x.x.", "x.xx x.xx"]),
        "x... x...",
        "x... x.x.",
        "x.x. x.x.",
        "x.x. xxxx",
      ],
      handbell: [
        ...repeat(2, ["x... x...", "x... ....", "x... x...", "x... x.x."]),
        ...repeat(2, ["x... x...", "x... x...", "x... x...", "x.x. x..."]),
        "x... x...",
        "x... x...",
        "x... x.x.",
        "x.x. x.x.",
      ],
      castanets: [
        ...repeat(2, ["..x. ..x.", "..x. .xx.", "..x. ..x.", "..xx ..x."]),
        ...repeat(2, ["..x. x.x.", "..x. ..x.", "..x. x.x.", "..xx .xx."]),
        "..x. ..x.",
        "..x. ..x.",
        "..x. x.x.",
        "..x. xxx.",
      ],
      triangle: [
        ...repeat(2, ["x... ....", ".... ..x.", "x... ....", ".... x.x."]),
        ...repeat(2, ["x... x...", ".... ..x.", "x... x...", "..x. ..x."]),
        "x... ....",
        ".... x...",
        "x... x...",
        ".... ..x.",
      ],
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

export const shiningStar: Song = {
  id: "shining-star",
  title: "シャイニングスター",
  artist: "魔王魂",
  music,
  gain: 1,
  bpm: 158,
  firstBarMs: 776,
  sections,
  tone: {
    wave:
      "cbbca9aa99aabbbcbaabbbcbaaaacormngkhnnkiojnniqjiohkhnpjgmmhpkpjmmhjhmolhpkoojqki" +
      "ogkgookmdobpllqomihjnmjknkjlokjnngjojoknjpjnmihnojhinoiilhilomknojkjnojmcnfnknkm" +
      "mglkmoijmklmoknonjhpiplnipkmnhhnokmjpnihnfjlqoioqjkimplngogmnlompjmojggkmilmgefh" +
      "pkhmkigjphokkkiknikiplkhokkjnmimloinjmnoppqqoqnmnknnfznmnknkojniniphnmmjpoiolokp" +
      "mqkkommkomnjnlolqmohqjmmnokpgpgplvlmknmlnimjnjnjminjnipkoniokolpkokkooljpmokpmnl" +
      "pkokqjokpohocpknjslmqoononnioolipmqmpqllplnlppllplnplqoj",
  },
};

/** みじかい版が使うところ。サビから終わりまで。 */
const SHORT_SECTIONS = ["サビ", "締め"];

// サビだけを遊ぶ、30 秒ほどのみじかい版。譜面は上のサビと締めをそのまま使う。
// 曲のファイルは、サビの 2 小節前から切り出してある (src/assets/music/README.md)。
export const shiningStarShort: Song = {
  ...shiningStar,
  id: "shining-star-short",
  title: "みじかい シャイニングスター",
  music: musicShort,
  // サビの頭までの 2 小節ぶん。
  firstBarMs: 3038,
  sections: sections.filter(({ name }) => SHORT_SECTIONS.includes(name)),
  tone: {
    wave:
      "nknnfznlnknkojniniohmmmjpoiolokpmpkkommkomnjmlolqmohqjmlnokpgpgplvlmknmlnimjnjnj" +
      "mininipkoniokolpkokkooljpmokpmnlpkokqjokpnhocpknjslmqoononnioolipmqlpqllplnlppll" +
      "plnplpoj",
  },
};

import type { PartId } from "#/config";
import { toTimeline, type IReadonlyTimeline, type ITimelineEntry } from "#/timeline/timeline";

// 「シャイニングスター」(音楽: 魔王魂) の 1 番の譜面。BPM 158・4/4 拍子。
//
// 1 行の文字列が 1 小節。8 文字で、1 文字が 8 分音符 1 つぶん。x で叩き、. は休み。
// 左から 1 拍目の表、1 拍目の裏、2 拍目の表……と並ぶ。見やすいように半分で空白を入れてよい。

type Section = { name: string; bars: Record<PartId, string[]> };

const BPM = 158;
/** 1 小節に入る 8 分音符の数。 */
export const STEPS_PER_BAR = 8;
/** 1 拍のミリ秒。 */
export const BEAT_MS = 60_000 / BPM;
/** 8 分音符 1 つぶんのミリ秒。 */
const STEP_MS = BEAT_MS / 2;
/** 曲のファイルの頭から、最初の小節の頭までのミリ秒。曲に合わせて譜面全体をずらすときは、ここを変える。 */
export const FIRST_BAR_MS = 776;

export const sections: Section[] = [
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

// 全パートを 1 本にまとめた譜面。startMs は曲を流し始める時刻。
export function createScore(startMs = 0): IReadonlyTimeline<PartId> {
  const entries: ITimelineEntry<PartId>[] = [];
  // 誤差が積もらないよう、時刻は頭からの 8 分音符の数で毎回求める。
  let sectionStep = 0;
  for (const { bars } of sections) {
    for (const [part, lines] of Object.entries(bars) as [PartId, string[]][]) {
      for (const [index, mark] of toSteps(lines).split("").entries()) {
        if (mark !== "x") continue;
        const time = startMs + FIRST_BAR_MS + (sectionStep + index) * STEP_MS;
        entries.push({ time, value: part });
      }
    }
    sectionStep += bars.taiko.length * STEPS_PER_BAR;
  }
  return toTimeline(entries);
}

/** 小節の並びを、見やすさのための空白を除いて 1 本の文字列につなぐ。 */
export function toSteps(bars: string[]): string {
  return bars.join("").replaceAll(" ", "");
}

function repeat(times: number, bars: string[]): string[] {
  return Array.from({ length: times }, () => bars).flat();
}

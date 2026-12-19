// 背景の絵 (src/assets/backgrounds/scenes/) を書き出す。舞台 8 通り × 調子 4 通りの 32 枚。
// 絵を直すときは、このファイルを変えてから次を実行し、書き出された SVG も一緒にコミットする。
//
//   node scripts/make-backgrounds.ts
//
// 舞台 (曲全体で決まる)
//   速さ: 丘とまるい木 (slow) / 山ととがった木と風 (fast)
//   高い音: 夜 (night) / 昼 (day)
//   低い音: 陸 (land) / 海 (sea)
// 調子 (場面ごとに替わる)
//   音の大きさ: うすい色 (quiet) / 濃い色と、昼は虹・夜は花火 (loud)
//   叩く数: ぽつんと自然だけ (few) / 家や船が増える (many)
//
// 同じ舞台の 4 枚は、ものの場所をそろえてある。few の絵にあるものは、many の絵でも同じ場所にある。
// 場面の替わり目で絵を重ねて入れ替えても、木や船が二重に見えない。
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const W = 1600;
const H = 900;

/** 絵 1 枚を決める 5 つの軸。どれも 0 か 1。 */
type Flags = { tempo: number; bright: number; bass: number; loud: number; dense: number };

/** ファイル名に並べる順。src/renderer/pixi/background.ts が同じ名前で読む。 */
const AXES: { key: keyof Flags; file: [string, string] }[] = [
  { key: "tempo", file: ["slow", "fast"] },
  { key: "bright", file: ["night", "day"] },
  { key: "bass", file: ["land", "sea"] },
  { key: "loud", file: ["quiet", "loud"] },
  { key: "dense", file: ["few", "many"] },
];

const PALETTES = {
  day: {
    quiet: {
      sky: "#e6f2ef",
      orb: "#fbe7a6",
      halo: "#fdf3d0",
      cloud: "#ffffff",
      far: ["#dcebc8", "#cfe3b8"],
      ground: "#bfd9a6",
      leaf: ["#b5d59c", "#a6cb8e"],
      trunk: "#c4ab8e",
      tuft: "#a7c88d",
      flower: ["#ffffff", "#f9d5d0"],
      heart: "#f7dc9a",
      star: "#ffffff",
      sea: ["#cfe6ea", "#bedde5", "#aed3df", "#9fcad9"],
      wall: "#fdf8ee",
      roof: ["#f3c6bf", "#f3dea6", "#c9dcec"],
      window: "#cfdfe6",
      sail: "#ffffff",
      bird: "#b9aca4",
    },
    loud: {
      sky: "#c6e8f2",
      orb: "#ffd24d",
      halo: "#ffeaa3",
      cloud: "#ffffff",
      far: ["#bfe39a", "#a6d680"],
      ground: "#93cd6c",
      leaf: ["#74c063", "#5fb257"],
      trunk: "#b07f52",
      tuft: "#6fb24f",
      flower: ["#ffffff", "#f79a8f", "#ffd23f"],
      heart: "#f5a83a",
      star: "#ffffff",
      sea: ["#86d2ea", "#66c2e2", "#4db2d8", "#3aa2cc"],
      wall: "#fff6e0",
      roof: ["#f47f72", "#ffc93a", "#5fa8dc"],
      window: "#8fd0e8",
      sail: "#ffffff",
      bird: "#7a6a62",
    },
  },
  night: {
    quiet: {
      sky: "#d7d9ec",
      orb: "#f8f0c8",
      halo: "#e4e5f3",
      cloud: "#f2f2f9",
      far: ["#cdd1e4", "#bfc5dc"],
      ground: "#b3bbd6",
      leaf: ["#a9bccb", "#9bb0c3"],
      trunk: "#a99ea8",
      tuft: "#9ca8c9",
      flower: ["#ffffff", "#e8ddf3"],
      heart: "#f3e6b0",
      star: "#fffbe0",
      sea: ["#c2c8e2", "#b3bad9", "#a5add1", "#98a1c9"],
      wall: "#eeeef6",
      roof: ["#d5c8e2", "#c5cfe6", "#e2d8c4"],
      window: "#fbeeb4",
      sail: "#f4f4fa",
      bird: "#a9a4bc",
    },
    loud: {
      sky: "#9aa2d8",
      orb: "#ffe27a",
      halo: "#b9bdea",
      cloud: "#c2c6ec",
      far: ["#8390cf", "#707dc3"],
      ground: "#5f6fb6",
      leaf: ["#5fa8ae", "#4a8f9e"],
      trunk: "#7a6a86",
      tuft: "#4e5da4",
      flower: ["#ffffff", "#f7c6c0", "#ffe27a"],
      heart: "#ffd23f",
      star: "#fff3b0",
      sea: ["#7585cc", "#6373c0", "#5262b4", "#4352a6"],
      wall: "#e6e4f6",
      roof: ["#f08fa6", "#ffcf5c", "#7fd0c8"],
      window: "#ffe27a",
      sail: "#f4f2ff",
      bird: "#c9ccf0",
    },
  },
};

const RAINBOW = ["#f79a8f", "#f9c27a", "#fbe38a", "#a9dba0", "#9cc7e6"];
const SPARKS = ["#ffb3c1", "#ffe27a", "#a8ecd8", "#ffd0a6"];

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const n = (v: number) => Number(v.toFixed(1));

function scene({ tempo, loud, bright, dense, bass }: Flags, id: number): string {
  const c = PALETTES[bright ? "day" : "night"][loud ? "loud" : "quiet"];
  // 並びは舞台だけで決める。調子を変えても、同じ場所に同じものが立つ。
  const rand = rng(211 + tempo * 7 + bass * 101);
  /** many の絵にだけ出すものを外す。few の絵は、core が true のものだけを描く。 */
  const shown = (core: boolean) => dense === 1 || core;
  const between = (a: number, b: number) => a + (b - a) * rand();
  /** 横に count 個、等間隔から少しずらして並べた x。 */
  const spread = (count: number, jitter = 0.6, from = 0, to = W) =>
    Array.from(
      { length: count },
      (_, i) => from + ((i + 0.5 + (rand() - 0.5) * jitter) / count) * (to - from),
    );
  const out: string[] = [];
  const defs: string[] = [];

  /** 陸なら地面の上の端、海なら水平線。 */
  const base = bass ? 540 : 690;

  out.push(`<rect width="${W}" height="${H}" fill="${c.sky}"/>`);

  // ---- 太陽か月
  const orbX = 1370;
  const orbY = 180;
  const orbR = 80;
  if (bright) {
    if (loud) {
      const rays: string[] = [];
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const r1 = orbR * 1.55;
        const r2 = orbR * (i % 2 ? 1.8 : 2.0);
        rays.push(
          `M${n(orbX + Math.cos(a) * r1)} ${n(orbY + Math.sin(a) * r1)}L${n(orbX + Math.cos(a) * r2)} ${n(orbY + Math.sin(a) * r2)}`,
        );
      }
      out.push(
        `<path d="${rays.join("")}" stroke="${c.halo}" stroke-width="${n(orbR * 0.16)}" stroke-linecap="round" fill="none"/>`,
      );
    }
    out.push(`<circle cx="${orbX}" cy="${orbY}" r="${n(orbR * 1.4)}" fill="${c.halo}"/>`);
    out.push(`<circle cx="${orbX}" cy="${orbY}" r="${orbR}" fill="${c.orb}"/>`);
  } else {
    if (loud)
      out.push(`<circle cx="${orbX}" cy="${orbY}" r="${n(orbR * 1.55)}" fill="${c.halo}"/>`);
    defs.push(
      `<mask id="moon${id}"><rect width="${W}" height="${H}" fill="#fff"/><circle cx="${n(orbX + orbR * 0.48)}" cy="${n(orbY - orbR * 0.3)}" r="${n(orbR * 0.86)}" fill="#000"/></mask>`,
    );
    out.push(
      `<circle cx="${orbX}" cy="${orbY}" r="${orbR}" fill="${c.orb}" mask="url(#moon${id})"/>`,
    );
  }

  // ---- 星 (夜)
  if (!bright) {
    const stars: string[] = [];
    for (const [i, x] of spread(24, 0.9).entries()) {
      const y = between(40, base - 190);
      const r = between(4, 7);
      if (!shown(i % 3 === 0)) continue;
      if (Math.hypot(x - orbX, y - orbY) < orbR * 2.1) continue;
      if (loud && i % 4 === 0) {
        const k = r * 2.6;
        const s = k * 0.22;
        stars.push(
          `<path d="M${n(x)} ${n(y - k)}Q${n(x + s)} ${n(y - s)} ${n(x + k)} ${n(y)}Q${n(x + s)} ${n(y + s)} ${n(x)} ${n(y + k)}Q${n(x - s)} ${n(y + s)} ${n(x - k)} ${n(y)}Q${n(x - s)} ${n(y - s)} ${n(x)} ${n(y - k)}Z"/>`,
        );
      } else stars.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}"/>`);
    }
    out.push(`<g fill="${c.star}">${stars.join("")}</g>`);
  }

  // ---- 音量が大きいとき: 昼は虹、夜は花火
  if (loud && bright) {
    const cx = 560;
    const cy = base + 70;
    const arcs = RAINBOW.map((color, i) => {
      const r = 520 - i * 30;
      return `<path d="M${cx - r} ${cy}A${r} ${r} 0 0 1 ${cx + r} ${cy}" stroke="${color}"/>`;
    });
    out.push(`<g fill="none" stroke-width="31" opacity="0.9">${arcs.join("")}</g>`);
  }
  if (loud && !bright) {
    const bursts = [
      [330, 235, 135],
      [760, 150, 165],
      [1060, 300, 110],
    ];
    for (const [i, [x, y, r]] of bursts.entries()) {
      const color = SPARKS[i % SPARKS.length];
      const other = SPARKS[(i + 1) % SPARKS.length];
      const rays: string[] = [];
      const dots: string[] = [];
      const count = 14;
      for (let k = 0; k < count; k++) {
        const a = (k / count) * Math.PI * 2 + i;
        const r1 = r * (k % 2 ? 0.3 : 0.42);
        const r2 = r * (k % 2 ? 0.74 : 1);
        rays.push(
          `M${n(x + Math.cos(a) * r1)} ${n(y + Math.sin(a) * r1)}L${n(x + Math.cos(a) * r2)} ${n(y + Math.sin(a) * r2)}`,
        );
        if (k % 2)
          dots.push(
            `<circle cx="${n(x + Math.cos(a) * r * 1.02)}" cy="${n(y + Math.sin(a) * r * 1.02)}" r="${n(r * 0.055)}"/>`,
          );
      }
      out.push(
        `<path d="${rays.join("")}" fill="none" stroke="${color}" stroke-width="${n(r * 0.07)}" stroke-linecap="round"/>`,
        `<g fill="${other}">${dots.join("")}</g>`,
        `<circle cx="${x}" cy="${y}" r="${n(r * 0.09)}" fill="${other}"/>`,
      );
    }
  }

  // ---- 雲。遅い曲はもこもこ、速い曲は風に流れた細長い形。
  const clouds: string[] = [];
  const cloudCount = 4;
  for (let i = 0; i < cloudCount; i++) {
    const s = between(0.95, 1.15);
    const wide = (tempo ? 230 : 190) * s;
    const limit = orbX - orbR * 2.3 - wide;
    const x = 50 + ((i + 0.5 + (rand() - 0.5) * 0.3) / cloudCount) * (limit - 50) - wide * 0.2;
    const y = i % 2 ? between(215, 250) : between(50, 85);
    if (!shown(i === 1 || i === 2)) continue;
    // 花火と重なる夜は、雲を出さない。
    if (loud && !bright) continue;
    if (tempo) {
      const len = 230 * s;
      const h = 30 * s;
      clouds.push(
        `<rect x="${n(x)}" y="${n(y)}" width="${n(len)}" height="${n(h)}" rx="${n(h / 2)}"/>` +
          `<rect x="${n(x + len * 0.28)}" y="${n(y + h * 1.25)}" width="${n(len * 0.62)}" height="${n(h * 0.8)}" rx="${n(h * 0.4)}"/>`,
      );
    } else {
      clouds.push(
        `<path transform="translate(${n(x)} ${n(y)}) scale(${n(s)})" d="M0 78a36 36 0 0 1 50-38a52 52 0 0 1 96 6a40 40 0 0 1 34 72h-170a30 30 0 0 1-10-40z"/>`,
      );
    }
  }
  out.push(`<g fill="${c.cloud}" opacity="${loud ? 1 : 0.92}">${clouds.join("")}</g>`);

  // ---- 部品
  const roundTree = (x: number, y: number, s: number, leaf: string) =>
    `<rect x="${n(x - 7 * s)}" y="${n(y - 46 * s)}" width="${n(14 * s)}" height="${n(50 * s)}" rx="${n(6 * s)}" fill="${c.trunk}"/>` +
    `<circle cx="${n(x)}" cy="${n(y - 62 * s)}" r="${n(38 * s)}" fill="${leaf}"/>`;
  const pointTree = (x: number, y: number, s: number, leaf: string) => {
    const w = 46 * s;
    const h = 118 * s;
    const foot = y - 22 * s;
    return (
      `<rect x="${n(x - 6 * s)}" y="${n(y - 26 * s)}" width="${n(12 * s)}" height="${n(30 * s)}" rx="${n(5 * s)}" fill="${c.trunk}"/>` +
      `<path d="M${n(x - w)} ${n(foot)}L${n(x)} ${n(foot - h * 0.62)}L${n(x + w)} ${n(foot)}ZM${n(x - w * 0.72)} ${n(foot - h * 0.4)}L${n(x)} ${n(foot - h)}L${n(x + w * 0.72)} ${n(foot - h * 0.4)}Z" fill="${leaf}" stroke="${leaf}" stroke-width="${n(12 * s)}" stroke-linejoin="round"/>`
    );
  };
  const tree = tempo ? pointTree : roundTree;
  const house = (x: number, y: number, s: number, roof: string) => {
    const w = 78 * s;
    const h = 60 * s;
    const top = y - h;
    // 速い曲はとがった屋根、遅い曲はまるい屋根。
    const roofPath = tempo
      ? `M${n(x - w * 0.66)} ${n(top)}L${n(x)} ${n(top - 62 * s)}L${n(x + w * 0.66)} ${n(top)}Z`
      : `M${n(x - w * 0.66)} ${n(top)}A${n(w * 0.66)} ${n(46 * s)} 0 0 1 ${n(x + w * 0.66)} ${n(top)}Z`;
    return (
      `<rect x="${n(x - w / 2)}" y="${n(top)}" width="${n(w)}" height="${n(h)}" rx="${n(5 * s)}" fill="${c.wall}"/>` +
      `<path d="${roofPath}" fill="${roof}" stroke="${roof}" stroke-width="${n(10 * s)}" stroke-linejoin="round"/>` +
      `<rect x="${n(x - w * 0.36)}" y="${n(top + 16 * s)}" width="${n(20 * s)}" height="${n(20 * s)}" rx="${n(4 * s)}" fill="${c.window}"/>` +
      `<path d="M${n(x + w * 0.08)} ${n(y)}v${n(-26 * s)}a${n(10 * s)} ${n(10 * s)} 0 0 1 ${n(20 * s)} 0v${n(26 * s)}z" fill="${c.trunk}"/>`
    );
  };
  const boat = (x: number, y: number, s: number, hull: string, tilt: number) =>
    `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(tilt)}) scale(${n(s)})">` +
    `<path d="M-4 -8V-128" stroke="${c.trunk}" stroke-width="7" stroke-linecap="round"/>` +
    `<path d="M6 -122L70 -22H6Z" fill="${c.sail}" stroke="${c.sail}" stroke-width="8" stroke-linejoin="round"/>` +
    `<path d="M-14 -104L-56 -22H-14Z" fill="${c.sail}" stroke="${c.sail}" stroke-width="8" stroke-linejoin="round" opacity="0.9"/>` +
    `<path d="M-74 -6H78L56 26H-52Z" fill="${hull}" stroke="${hull}" stroke-width="10" stroke-linejoin="round"/>` +
    `</g>`;

  if (!bass) {
    // ================= 陸 =================
    const groundY = (x: number) =>
      tempo
        ? base + 50 - (100 * x) / W + 9 * Math.sin((x / W) * Math.PI * 3)
        : base - 12 + 28 * Math.cos((x / W) * Math.PI * 1.8 + 0.6);

    // 奥の景色。遅い曲はまるい丘、速い曲はとがった山。
    if (tempo) {
      const peaks = [
        [250, 330, 330],
        [760, 250, 300],
        [1190, 380, 350],
        [1580, 220, 260],
      ];
      for (const [i, [x, up, half]] of peaks.entries()) {
        const foot = base + 90;
        const color = c.far[i % 2];
        out.push(
          `<path d="M${x - half} ${foot}L${x} ${base - up}L${x + half} ${foot}Z" fill="${color}" stroke="${color}" stroke-width="40" stroke-linejoin="round"/>`,
        );
      }
    } else {
      out.push(
        `<ellipse cx="300" cy="${base - 150 + 380}" rx="760" ry="380" fill="${c.far[0]}"/>`,
        `<ellipse cx="1380" cy="${base - 105 + 380}" rx="700" ry="380" fill="${c.far[1]}"/>`,
      );
    }

    const edge: string[] = [];
    for (let x = 0; x <= W; x += 40) edge.push(`${x} ${n(groundY(x))}`);
    out.push(`<path d="M${edge.join("L")}V${H}H0Z" fill="${c.ground}"/>`);

    // 木と家。音数が多いと町になる。
    const things: { y: number; svg: string }[] = [];
    for (const [i, x] of spread(11, 0.5, 30, W - 30).entries()) {
      const y = groundY(x) + between(10, 60);
      const s = between(1.0, 1.4);
      const isHouse = i % 3 === 1;
      if (!shown(i === 2 || i === 8)) continue;
      if (isHouse) things.push({ y, svg: house(x, y + 14, s * 1.15, c.roof[(i >> 1) % 3]) });
      else things.push({ y, svg: tree(x, y, s, c.leaf[i % 2]) });
    }
    things.sort((a, b) => a.y - b.y);
    out.push(things.map((thing) => thing.svg).join(""));

    // 草。速い曲は風で右へなびく。
    const tufts: string[] = [];
    for (const [i, x] of spread(10, 0.8).entries()) {
      const y = between(groundY(x) + 95, H - 30);
      const lean = tempo ? 16 : 0;
      if (!shown(i % 3 === 0)) continue;
      tufts.push(
        `M${n(x)} ${n(y)}l${n(-8 + lean)} -22M${n(x)} ${n(y)}l${n(2 + lean)} -26M${n(x)} ${n(y)}l${n(12 + lean)} -20`,
      );
    }
    out.push(
      `<path d="${tufts.join("")}" fill="none" stroke="${c.tuft}" stroke-width="6" stroke-linecap="round"/>`,
    );

    // 花。
    const flowers: string[] = [];
    for (const [i, x] of spread(18, 0.9).entries()) {
      const y = between(groundY(x) + 95, H - 24);
      const r = between(9, 12);
      if (!shown(i % 6 === 0)) continue;
      flowers.push(
        `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${c.flower[i % c.flower.length]}"/><circle cx="${n(x)}" cy="${n(y)}" r="${n(r * 0.44)}" fill="${c.heart}"/>`,
      );
    }
    out.push(flowers.join(""));
  } else {
    // ================= 海 =================
    // 島。遅い曲はまるい島、速い曲はとがった岩。
    const islands = [
      [290, 220, 1.0],
      [860, 150, 0.8],
      [1330, 190, 0.95],
    ];
    for (const [i, [x, half, s]] of islands.entries()) {
      const color = c.far[i % 2];
      if (!shown(i === 0)) continue;
      if (tempo) {
        const up = 190 * s;
        out.push(
          `<path d="M${x - half} ${base + 30}L${n(x - half * 0.2)} ${n(base - up)}L${n(x + half * 0.25)} ${n(base - up * 0.5)}L${n(x + half * 0.55)} ${n(base - up * 0.78)}L${x + half} ${base + 30}Z" fill="${color}" stroke="${color}" stroke-width="30" stroke-linejoin="round"/>`,
        );
      } else {
        out.push(
          `<ellipse cx="${x}" cy="${base + 20}" rx="${half}" ry="${n(110 * s)}" fill="${color}"/>`,
          tree(x - half * 0.25, base - 78 * s, 1.0 * s, c.leaf[0]),
          tree(x + half * 0.2, base - 82 * s, 0.75 * s, c.leaf[1]),
        );
      }
    }

    // 海。奥から手前へ、波の帯を重ねる。遅い曲はなだらか、速い曲はとがった波。
    out.push(`<rect y="${base}" width="${W}" height="${H - base}" fill="${c.sea[0]}"/>`);
    const crests: string[] = [];
    for (let k = 1; k <= 3; k++) {
      const y0 = base + (tempo ? 20 : 45) + (k - 1) * (tempo ? 112 : 105);
      const amp = tempo ? 26 + k * 10 : 7;
      const length = tempo ? 150 + k * 34 : 520;
      const shift = k * 97;
      const points: string[] = [];
      for (let x = -20; x <= W + 20; x += 8) {
        const phase = ((x + shift) / length) * Math.PI;
        const y = tempo
          ? y0 - amp * (1 - Math.abs(Math.sin(phase))) ** 1.3
          : y0 + amp * Math.sin(phase * 2);
        points.push(`${x} ${n(y)}`);
      }
      out.push(`<path d="M${points.join("L")}V${H}H-20Z" fill="${c.sea[k]}"/>`);
      if (tempo) crests.push(`M${points.join("L")}`);
    }
    if (tempo)
      out.push(
        `<path d="${crests.join("")}" fill="none" stroke="#ffffff" stroke-width="7" stroke-linejoin="round" opacity="${loud ? 0.85 : 0.75}"/>`,
      );
    else {
      // 静かな水面のきらめき。
      const glints: string[] = [];
      for (const [i, x] of spread(12, 0.9).entries()) {
        const y = between(base + 30, H - 30);
        const len = between(50, 110);
        if (!shown(i % 2 === 0)) continue;
        glints.push(`M${n(x - len / 2)} ${n(y)}h${n(len)}`);
      }
      out.push(
        `<path d="${glints.join("")}" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity="${loud ? 0.8 : 0.7}"/>`,
      );
    }

    // 船。音数が多いと船団になる。
    const boats: { y: number; svg: string }[] = [];
    for (const [i, x] of spread(6, 0.5, 80, W - 80).entries()) {
      const y = [640, 790, 690, 740, 620, 830][i] + between(-12, 12);
      const s = 0.55 + ((y - 600) / 240) * 0.75;
      const tilt = tempo ? (i % 2 ? -11 : 9) : 0;
      if (!shown(i === 3)) continue;
      boats.push({ y, svg: boat(x, y, s, c.roof[i % 3], tilt) });
    }
    boats.sort((a, b) => a.y - b.y);
    out.push(boats.map((item) => item.svg).join(""));
  }

  // ---- 風の線と鳥。速い曲だけ。
  if (tempo) {
    const lines: string[] = [];
    for (const [i, x] of spread(6, 0.8).entries()) {
      const y = between(base - 230, base - 20);
      const len = between(130, 230);
      if (!shown(i % 2 === 0)) continue;
      lines.push(`M${n(x - len / 2)} ${n(y)}q${n(len / 2)} ${n(-len * 0.12)} ${n(len)} 0`);
    }
    out.push(
      `<path d="${lines.join("")}" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity="0.8"/>`,
    );
    if (bright) {
      const birds: string[] = [];
      for (const [i, x] of spread(5, 0.8, 120, orbX - 260).entries()) {
        const y = between(120, 330);
        const k = between(0.9, 1.4);
        if (!shown(i % 2 === 1)) continue;
        birds.push(
          `M${n(x - 22 * k)} ${n(y)}q${n(11 * k)} ${n(-16 * k)} ${n(22 * k)} 0q${n(11 * k)} ${n(-16 * k)} ${n(22 * k)} 0`,
        );
      }
      out.push(
        `<path d="${birds.join("")}" fill="none" stroke="${c.bird}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`,
      );
    }
  }

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}">` +
    (defs.length ? `<defs>${defs.join("")}</defs>` : "") +
    out.join("") +
    `</svg>`
  );
}

const outDir = join(dirname(fileURLToPath(import.meta.url)), "../src/assets/backgrounds/scenes");
mkdirSync(outDir, { recursive: true });

for (let id = 0; id < 32; id++) {
  const flags = Object.fromEntries(AXES.map((axis, bit) => [axis.key, (id >> bit) & 1])) as Flags;
  const name = AXES.map((axis) => axis.file[flags[axis.key]]).join("-");
  writeFileSync(join(outDir, `${name}.svg`), `${scene(flags, id)}\n`);
}
console.log(`${outDir} に 32 枚を書き出した`);

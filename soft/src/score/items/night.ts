import { biome, box, dot, eyes, line, oval, ring, shape, star } from "#/score/items/draw";

// 魔法の夜。紫の場面に出る。
export const NIGHT = biome(260, 315, {
  ghost: (c) =>
    shape("M26 94V52Q26 24 50 24Q74 24 74 52V94L66 86L58 94L50 86L42 94L34 86Z", c.white, 3) +
    eyes(c, 42, 58, 50, 3) +
    oval(50, 62, 3, 4, c.ink) +
    dot(36, 58, 3, c.red) +
    dot(64, 58, 3, c.red),
  crystalBall: (c) =>
    shape("M30 94L36 78H64L70 94Z", c.deep, 3) +
    dot(50, 52, 28, c.main) +
    dot(50, 52, 20, c.cool) +
    star(50, 52, 10, 4.5, c.yellow, 2) +
    line("M30 44Q33 32 44 27", c.white, 3),
  tower: (c) =>
    line("M50 12V4", c.deep, 2) +
    shape("M50 3L60 6L50 9Z", c.red, 1) +
    box(36, 40, 28, 54, c.pale, 3) +
    shape("M30 42L50 12L70 42Z", c.main, 5) +
    shape("M45 64V56a5 5 0 0 1 10 0V64Z", c.yellow, 1) +
    shape("M44 94V82a6 6 0 0 1 12 0V94Z", c.deep, 1),
  moon: (c) =>
    star(78, 30, 8, 3.5, c.yellow, 2) +
    shape("M60 18A38 38 0 1 0 86 72A30 30 0 1 1 60 18Z", c.yellow, 3) +
    line("M34 52Q38 56 42 52", c.ink, 2) +
    dot(36, 62, 3, c.red),
  owl: (c) =>
    dot(43, 93, 4, c.yellow) +
    dot(57, 93, 4, c.yellow) +
    shape("M30 40L30 24L42 34Z", c.main, 3) +
    shape("M70 40L70 24L58 34Z", c.main, 3) +
    oval(27, 68, 5, 14, c.deep) +
    oval(73, 68, 5, 14, c.deep) +
    oval(50, 62, 24, 30, c.main) +
    oval(50, 72, 14, 17, c.pale) +
    dot(40, 50, 9, c.white) +
    dot(60, 50, 9, c.white) +
    dot(40, 50, 3.5, c.ink) +
    dot(60, 50, 3.5, c.ink) +
    shape("M46 58H54L50 65Z", c.yellow, 2),
  castle: (c) =>
    box(40, 34, 20, 26, c.pale, 2) +
    shape("M36 36L50 12L64 36Z", c.deep, 4) +
    box(22, 54, 56, 40, c.pale, 3) +
    box(14, 40, 18, 54, c.main, 3) +
    box(68, 40, 18, 54, c.main, 3) +
    shape("M10 42L23 18L36 42Z", c.deep, 4) +
    shape("M64 42L77 18L90 42Z", c.deep, 4) +
    shape("M42 94V76a8 8 0 0 1 16 0V94Z", c.deep, 1) +
    box(20, 52, 6, 9, c.yellow, 3) +
    box(74, 52, 6, 9, c.yellow, 3) +
    box(47, 42, 6, 9, c.yellow, 3),
  wand: (c) =>
    line("M68 92L40 44", c.wood, 5) +
    star(36, 34, 18, 8, c.yellow, 4) +
    dot(66, 26, 3, c.pale) +
    dot(74, 44, 2, c.pale) +
    dot(58, 12, 2, c.pale),
  witchHat: (c) =>
    oval(50, 86, 40, 8, c.deep) +
    shape("M30 84Q42 50 56 14Q62 50 72 84Z", c.main, 5) +
    shape("M31 82L34 72H69L71 82Z", c.yellow, 2) +
    box(46, 71, 10, 11, c.white, 2),
  cat: (c) =>
    line("M68 88Q86 86 82 66", c.deep, 5) +
    shape("M32 94Q30 62 50 60Q70 62 68 94Z", c.deep, 3) +
    shape("M35 40L36 22L48 32Z", c.deep, 3) +
    shape("M65 40L64 22L52 32Z", c.deep, 3) +
    dot(50, 46, 17, c.deep) +
    dot(43, 46, 3.2, c.yellow) +
    dot(57, 46, 3.2, c.yellow) +
    dot(43, 46, 1.3, c.ink) +
    dot(57, 46, 1.3, c.ink) +
    dot(50, 52, 1.6, c.red),
  cauldron: (c) =>
    dot(40, 38, 5, c.cool) +
    dot(56, 30, 4, c.cool) +
    dot(63, 42, 3, c.cool) +
    line("M34 90L30 96M66 90L70 96", c.ink, 4) +
    shape("M20 54Q18 92 50 92Q82 92 80 54Z", c.deep, 4) +
    box(16, 48, 68, 10, c.ink, 5) +
    oval(50, 52, 28, 4, c.cool),
  potion: (c) =>
    box(42, 22, 16, 10, c.wood, 3) +
    box(43, 30, 14, 24, c.pale, 3) +
    dot(50, 70, 24, c.pale) +
    shape("M27 70Q50 62 73 70Q72 94 50 94Q28 94 27 70Z", c.main, 1) +
    dot(44, 80, 3, c.white) +
    dot(56, 74, 2, c.white) +
    dot(68, 30, 2.5, c.yellow) +
    dot(30, 40, 2, c.yellow),
  book: (c) =>
    star(50, 36, 10, 4.5, c.yellow, 2) +
    dot(34, 44, 2.5, c.yellow) +
    dot(68, 46, 2.5, c.yellow) +
    shape("M8 66H92V95H8Z", c.main, 4) +
    shape("M12 60Q30 52 50 60V90Q30 82 12 90Z", c.white, 3) +
    shape("M88 60Q70 52 50 60V90Q70 82 88 90Z", c.white, 3) +
    line("M20 68Q30 64 42 68M20 76Q30 72 42 76M58 68Q70 64 80 68M58 76Q70 72 80 76", c.cool, 2),
  broom: (c) =>
    line("M22 20L62 68", c.wood, 5) +
    shape("M54 62L70 54L92 86L68 96Z", c.yellow, 5) +
    line("M56 64L70 56", c.red, 5),
  key: (c) =>
    ring(34, 40, 13, c.yellow, 7) +
    line("M44 50L80 86", c.yellow, 7) +
    line("M68 74L76 66M76 82L84 74", c.yellow, 6),
  lantern: (c) =>
    line("M40 28Q50 10 60 28", c.deep, 3) +
    box(34, 34, 32, 46, c.yellow, 6) +
    shape("M50 46Q58 58 50 68Q42 58 50 46Z", c.orange, 1) +
    box(36, 26, 28, 9, c.deep, 3) +
    box(32, 80, 36, 12, c.deep, 4),
  candle: (c) =>
    ring(80, 84, 6, c.deep, 3) +
    oval(50, 90, 28, 6, c.deep) +
    box(40, 44, 20, 46, c.white, 4) +
    dot(42, 50, 4, c.white) +
    line("M50 44V38", c.ink, 2) +
    shape("M50 14Q62 30 50 40Q38 30 50 14Z", c.yellow, 2) +
    shape("M50 26Q56 34 50 39Q44 34 50 26Z", c.orange, 1),
});

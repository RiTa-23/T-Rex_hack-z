import { biome, box, dot, eyes, line, oval, shape } from "#/score/items/draw";

// 森。緑の場面に出る。
export const FOREST = biome(75, 150, {
  sprout: (c) =>
    oval(50, 92, 22, 5, c.wood) +
    line("M50 90V62", c.green, 4) +
    shape("M50 64C36 64 28 52 30 42C44 42 50 52 50 64Z", c.main, 2) +
    shape("M50 64C64 64 72 52 70 42C56 42 50 52 50 64Z", c.cool, 2),
  clover: (c) =>
    line("M50 94Q54 80 50 66", c.deep, 3) +
    dot(37, 47, 13, c.main) +
    dot(63, 47, 13, c.main) +
    dot(50, 34, 13, c.cool) +
    dot(50, 60, 13, c.cool) +
    dot(50, 47, 4, c.pale),
  tulip: (c) =>
    line("M50 94V56", c.green, 4) +
    shape("M50 90C34 84 30 70 32 62C44 68 50 78 50 90Z", c.green, 2) +
    shape("M50 90C66 84 70 70 68 62C56 68 50 78 50 90Z", c.green, 2) +
    shape("M34 30L42 40L50 28L58 40L66 30V48Q66 60 50 60Q34 60 34 48Z", c.red, 4),
  roundTree: (c) =>
    box(44, 60, 12, 36, c.wood, 5) +
    dot(50, 40, 30, c.main) +
    dot(40, 36, 4, c.red) +
    dot(60, 46, 4, c.red) +
    dot(54, 26, 4, c.red),
  rabbit: (c) =>
    dot(68, 84, 5, c.pale) +
    oval(42, 30, 5, 16, c.white) +
    oval(58, 30, 5, 16, c.white) +
    oval(42, 30, 2, 11, c.red) +
    oval(58, 30, 2, 11, c.red) +
    oval(50, 78, 18, 16, c.white) +
    dot(50, 54, 14, c.white) +
    eyes(c, 45, 55, 54) +
    dot(50, 59, 1.5, c.red),
  fox: (c) =>
    shape("M70 90Q90 86 84 64Q76 74 68 80Z", c.orange, 3) +
    dot(84, 67, 4, c.white) +
    shape("M30 94Q28 66 50 64Q72 66 70 94Z", c.orange, 3) +
    shape("M30 44L36 24L46 36H54L64 24L70 44Q70 62 50 62Q30 62 30 44Z", c.orange, 3) +
    shape("M38 52Q50 46 62 52Q58 62 50 62Q42 62 38 52Z", c.white, 1) +
    eyes(c, 43, 57, 46) +
    dot(50, 56, 2, c.ink),
  berryBush: (c) =>
    dot(34, 78, 17, c.main) +
    dot(66, 78, 17, c.main) +
    dot(50, 66, 22, c.cool) +
    dot(40, 66, 4, c.red) +
    dot(58, 56, 4, c.red) +
    dot(62, 76, 4, c.red) +
    dot(34, 84, 4, c.red) +
    dot(50, 80, 4, c.red),
  stumpHouse: (c) =>
    shape("M28 94Q32 70 30 48H70Q68 70 72 94Z", c.wood, 4) +
    shape("M22 50Q50 16 78 50Z", c.main, 5) +
    shape("M44 94V80a6 6 0 0 1 12 0V94Z", c.deep, 1) +
    dot(60, 66, 5, c.yellow) +
    dot(40, 64, 4, c.yellow),
  acorn: (c) =>
    line("M50 32Q50 24 56 20", c.deep, 3) +
    shape("M30 52Q30 92 50 94Q70 92 70 52Z", c.wood, 4) +
    shape("M26 54Q26 32 50 32Q74 32 74 54Z", c.deep, 4) +
    oval(40, 70, 3, 8, c.white),
  hedgehog: (c) =>
    shape(
      "M24 86L18 70L28 72L26 56L38 62L40 46L50 56L58 42L64 56L76 50L74 66L84 68L78 82L82 94H24Z",
      c.deep,
      3,
    ) +
    oval(30, 84, 15, 10, c.orange) +
    dot(26, 81, 2, c.ink) +
    dot(16, 86, 2.5, c.ink),
  bear: (c) =>
    dot(34, 32, 7, c.wood) +
    dot(66, 32, 7, c.wood) +
    oval(50, 78, 22, 18, c.wood) +
    oval(50, 82, 12, 11, c.white) +
    dot(50, 48, 20, c.wood) +
    oval(50, 54, 9, 7, c.white) +
    eyes(c, 43, 57, 46) +
    dot(50, 51, 2.5, c.ink),
  bird: (c) =>
    line("M46 86V96M56 86V96", c.wood, 2) +
    shape("M30 70L14 60L18 78Z", c.sky, 3) +
    oval(50, 70, 22, 18, c.sky) +
    oval(54, 76, 13, 10, c.white) +
    shape("M36 66Q50 62 56 76Q44 82 36 66Z", c.cool, 2) +
    shape("M70 62L82 66L70 70Z", c.yellow, 2) +
    dot(62, 62, 2.2, c.ink),
  signpost: (c) =>
    box(46, 36, 8, 60, c.wood, 3) +
    shape("M24 30H68L78 39L68 48H24Z", c.pale, 3) +
    shape("M76 54H32L22 63L32 72H76Z", c.main, 3) +
    dot(38, 94, 5, c.green) +
    dot(62, 94, 5, c.green),
  cabin: (c) =>
    box(62, 28, 8, 18, c.deep, 2) +
    box(22, 56, 56, 38, c.wood, 4) +
    line("M26 68H74M26 82H74", c.pale, 2) +
    shape("M14 58L50 26L86 58Z", c.main, 6) +
    box(44, 70, 12, 24, c.deep, 5) +
    box(27, 66, 11, 11, c.yellow, 2),
  pine: (c) =>
    box(45, 78, 10, 18, c.wood, 3) +
    shape("M22 80L50 46L78 80Z", c.main, 5) +
    shape("M28 60L50 30L72 60Z", c.cool, 5) +
    shape("M34 42L50 16L66 42Z", c.main, 5),
  snail: (c) =>
    line("M20 66L16 56M25 66L28 56", c.pale, 2.5) +
    line("M22 86V68", c.pale, 7) +
    shape("M14 94Q14 84 26 84H70Q80 84 80 94Z", c.pale, 3) +
    dot(54, 68, 22, c.main) +
    line("M54 68a5 5 0 1 1 5 5a11 11 0 1 1-11-11", c.deep, 3) +
    dot(22, 74, 1.8, c.ink),
  frog: (c) =>
    oval(28, 93, 9, 4, c.deep) +
    oval(72, 93, 9, 4, c.deep) +
    oval(50, 80, 26, 16, c.main) +
    oval(50, 84, 14, 9, c.pale) +
    dot(36, 50, 8, c.main) +
    dot(64, 50, 8, c.main) +
    oval(50, 62, 22, 14, c.main) +
    dot(36, 50, 5, c.white) +
    dot(64, 50, 5, c.white) +
    dot(36, 50, 2.2, c.ink) +
    dot(64, 50, 2.2, c.ink) +
    line("M40 66Q50 72 60 66", c.ink, 2),
});

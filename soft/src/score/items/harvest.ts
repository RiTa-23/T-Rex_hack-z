import { around, biome, box, dot, eyes, line, oval, shape } from "#/score/items/draw";

// みのりの秋とさばく。橙から黄色の場面に出る。
export const HARVEST = biome(15, 75, {
  campfire: (c) =>
    line("M30 92L70 84M30 84L70 92", c.wood, 7) +
    shape("M50 30C66 50 70 62 62 76Q50 86 38 76C30 62 40 52 50 30Z", c.main, 3) +
    shape("M50 54C58 64 58 72 54 78Q50 81 46 78C42 72 44 64 50 54Z", c.yellow, 2),
  mapleTree: (c) =>
    box(45, 62, 10, 34, c.wood, 4) +
    dot(32, 54, 14, c.warm) +
    dot(68, 54, 14, c.cool) +
    dot(50, 42, 24, c.main) +
    dot(80, 86, 3, c.main) +
    dot(22, 80, 3, c.warm),
  pumpkin: (c) =>
    box(46, 44, 8, 14, c.green, 3) +
    oval(32, 74, 16, 20, c.deep) +
    oval(68, 74, 16, 20, c.deep) +
    oval(50, 74, 18, 22, c.main),
  appleBasket: (c) =>
    line("M26 66Q50 22 74 66", c.wood, 3) +
    dot(38, 60, 10, c.red) +
    dot(61, 58, 11, c.main) +
    dot(50, 52, 10, c.red) +
    oval(55, 41, 5, 3, c.green) +
    shape("M24 66H76L70 94H30Z", c.wood, 4) +
    line("M27 76H73M29 85H71", c.pale, 2),
  scarecrow: (c) =>
    box(47, 50, 6, 46, c.wood, 2) +
    line("M22 58H78", c.wood, 5) +
    shape("M36 54H64L68 80H32Z", c.main, 4) +
    dot(50, 38, 12, c.pale) +
    shape("M34 30H66L58 28L52 12L44 28Z", c.deep, 3) +
    eyes(c, 46, 54, 38) +
    line("M46 43Q50 46 54 43", c.ink, 1.6),
  mushroom: (c) =>
    shape("M40 94Q38 70 42 62H58Q62 70 60 94Z", c.white, 4) +
    shape("M16 64Q50 10 84 64Z", c.main, 5) +
    dot(38, 48, 5, c.white) +
    dot(58, 40, 6, c.white) +
    dot(66, 56, 4, c.white),
  hen: (c) =>
    line("M44 88V96M54 88V96", c.yellow, 3) +
    shape("M28 66L14 50L32 58Z", c.pale, 4) +
    oval(48, 72, 24, 20, c.white) +
    dot(66, 40, 4, c.red) +
    dot(72, 42, 4, c.red) +
    dot(68, 52, 11, c.white) +
    shape("M78 52L86 55L78 58Z", c.yellow, 2) +
    dot(70, 50, 2, c.ink) +
    oval(44, 72, 12, 9, c.pale),
  windmill: (c) =>
    shape("M38 94L44 44H56L62 94Z", c.pale, 4) +
    box(46, 78, 8, 16, c.deep, 4) +
    line("M50 44L28 22M50 44L72 22M50 44L72 66M50 44L28 66", c.main, 8) +
    dot(50, 44, 5, c.deep),
  haystack: (c) =>
    shape("M18 94Q20 40 50 32Q80 40 82 94Z", c.yellow, 5) +
    line("M36 60V80M50 50V78M64 62V82", c.wood, 2) +
    dot(50, 30, 5, c.wood),
  wheat: (c) =>
    line("M50 94V40M38 94Q34 66 30 50M62 94Q66 66 70 50", c.wood, 3) +
    oval(50, 32, 6, 14, c.yellow) +
    oval(28, 42, 6, 13, c.yellow) +
    oval(72, 42, 6, 13, c.yellow) +
    box(38, 78, 24, 7, c.main, 3),
  camel: (c) =>
    line("M22 60Q16 66 18 74", c.main, 3) +
    line("M30 68V94M42 70V94M58 70V94M68 68V94", c.main, 6) +
    line("M72 58Q80 44 78 30", c.main, 9) +
    dot(38, 48, 11, c.main) +
    dot(56, 48, 11, c.main) +
    oval(48, 60, 26, 14, c.main) +
    oval(82, 28, 9, 6, c.main) +
    dot(84, 26, 1.5, c.ink) +
    box(37, 50, 20, 14, c.pale, 3),
  pyramid: (c) =>
    dot(22, 30, 9, c.yellow) +
    shape("M10 94L50 28L90 94Z", c.main, 4) +
    shape("M50 28L90 94H62Z", c.deep, 3),
  tent: (c) =>
    line("M50 30V18", c.wood, 3) +
    shape("M50 18L64 22L50 26Z", c.red, 2) +
    shape("M14 94L50 30L86 94Z", c.main, 5) +
    shape("M40 94L50 62L60 94Z", c.deep, 3),
  halfSun: (c) =>
    line(
      "M50 54V44M21.7 65.7L14.6 58.6M78.3 65.7L85.4 58.6M13 78.7L3.8 74.9M87 78.7L96.2 74.9M34.7 57L30.9 47.8M65.3 57L69.1 47.8",
      c.warm,
      4,
    ) +
    shape("M18 94A32 32 0 0 1 82 94Z", c.yellow, 3) +
    eyes(c, 42, 58, 80) +
    line("M44 86Q50 90 56 86", c.ink, 2),
  sunflower: (c) =>
    line("M50 94V56", c.green, 4) +
    oval(40, 76, 9, 5, c.green) +
    oval(60, 82, 9, 5, c.green) +
    around(10, 50, 36, 18, (x, y) => dot(x, y, 8, c.yellow)) +
    dot(50, 36, 13, c.wood),
  cactus: (c) =>
    line("M40 62H28V46", c.green, 9) +
    line("M60 70H74V52", c.green, 9) +
    box(40, 30, 20, 64, c.green, 10) +
    dot(50, 28, 5, c.red) +
    dot(50, 48, 1.5, c.white) +
    dot(50, 62, 1.5, c.white) +
    dot(50, 76, 1.5, c.white),
  palm: (c) =>
    line("M52 94Q46 70 50 44", c.wood, 7) +
    line(
      "M50 44Q30 30 14 44M50 44Q70 30 86 44M50 44Q36 20 24 18M50 44Q64 20 76 18M50 44Q50 24 50 14",
      c.green,
      6,
    ) +
    dot(46, 48, 4, c.deep) +
    dot(55, 49, 4, c.deep),
});

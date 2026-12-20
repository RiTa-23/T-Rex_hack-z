import { biome, box, dot, eyes, line, oval, shape, turn } from "#/score/items/draw";

// 雪と氷。青い場面に出る。
export const SNOW = biome(215, 260, {
  seal: (c) =>
    shape("M14 92L4 84L6 96Z", c.pale, 3) +
    shape("M12 92Q20 70 44 66Q56 50 70 50Q84 52 82 66Q80 80 64 88Q50 94 12 92Z", c.pale, 3) +
    shape("M46 88Q56 80 62 90Z", c.main, 3) +
    dot(73, 60, 2, c.ink) +
    dot(83, 63, 2, c.ink) +
    dot(75, 67, 3, c.red),
  iceberg: (c) =>
    shape("M10 94L26 52L40 64L54 30L72 58L82 48L92 94Z", c.pale, 4) +
    shape("M54 30L72 58L66 94H50Z", c.main, 2),
  penguin: (c) =>
    oval(40, 94, 8, 3.5, c.orange) +
    oval(60, 94, 8, 3.5, c.orange) +
    oval(27, 68, 5, 14, c.deep) +
    oval(73, 68, 5, 14, c.deep) +
    oval(50, 64, 22, 28, c.deep) +
    oval(50, 72, 14, 19, c.white) +
    dot(43, 48, 3, c.white) +
    dot(57, 48, 3, c.white) +
    dot(43, 48, 1.4, c.ink) +
    dot(57, 48, 1.4, c.ink) +
    shape("M46 54H54L50 60Z", c.orange, 2),
  polarBear: (c) =>
    dot(35, 33, 6, c.white) +
    dot(65, 33, 6, c.white) +
    oval(50, 78, 24, 18, c.white) +
    dot(50, 48, 19, c.white) +
    oval(50, 54, 8, 6, c.pale) +
    eyes(c, 43, 57, 46) +
    dot(50, 51, 2.5, c.ink) +
    box(34, 63, 32, 7, c.red, 3) +
    box(58, 65, 7, 16, c.red, 3),
  igloo: (c) =>
    shape("M12 94Q12 44 50 44Q88 44 88 94Z", c.white, 3) +
    line("M15 78H85M22 62H78M38 46V62M62 46V62M28 62V78M50 62V78M72 62V78", c.main, 2) +
    shape("M38 94V80a12 12 0 0 1 24 0V94Z", c.deep, 2),
  snowman: (c) =>
    line("M32 70L18 58M68 70L82 58", c.wood, 2.5) +
    dot(50, 76, 20, c.white) +
    dot(50, 46, 14, c.white) +
    box(40, 20, 20, 14, c.deep, 2) +
    box(34, 32, 32, 4, c.deep, 2) +
    box(37, 56, 26, 6, c.red, 3) +
    eyes(c, 45, 55, 43) +
    shape("M50 47L62 49L50 51Z", c.orange, 1) +
    dot(50, 70, 2, c.ink) +
    dot(50, 80, 2, c.ink),
  snowyFir: (c) =>
    box(45, 80, 10, 16, c.wood, 3) +
    shape("M22 82L50 48L78 82Z", c.main, 5) +
    shape("M28 62L50 32L72 62Z", c.cool, 5) +
    shape("M34 44L50 18L66 44Z", c.main, 5) +
    shape("M41 32L50 18L59 32Q50 36 41 32Z", c.white, 4) +
    dot(36, 60, 4, c.white) +
    dot(62, 56, 4, c.white) +
    dot(44, 76, 4, c.white) +
    dot(66, 78, 4, c.white),
  sled: (c) =>
    box(40, 44, 24, 24, c.main, 3) +
    box(50, 44, 4, 24, c.yellow) +
    dot(46, 42, 5, c.yellow) +
    dot(58, 42, 5, c.yellow) +
    line("M30 92V76M66 92V76", c.deep, 3) +
    line("M16 92H80Q90 92 88 80", c.deep, 4) +
    box(18, 68, 60, 9, c.red, 4),
  snowflake: (c) =>
    line("M20 54H80M35 28L65 80M65 28L35 80", c.main, 5) +
    line(
      "M28 46L20 54L28 62M72 46L80 54L72 62M31 38L35 28L45 31M69 70L65 80L55 77M69 38L65 28L55 31M31 70L35 80L45 77",
      c.main,
      3,
    ) +
    dot(50, 54, 7, c.pale),
  mitten: (c) =>
    turn(30, 72, 56, oval(72, 56, 8, 13, c.main)) +
    shape("M32 40Q32 22 50 22Q68 22 68 40V78H32Z", c.main, 6) +
    box(28, 76, 44, 16, c.pale, 5) +
    dot(50, 50, 7, c.white),
  knitCap: (c) =>
    dot(50, 26, 10, c.white) +
    shape("M22 78Q22 34 50 34Q78 34 78 78Z", c.main, 4) +
    line("M25 60H75", c.pale, 5) +
    box(18, 76, 64, 16, c.pale, 7),
  reindeer: (c) =>
    line("M70 38L64 22M64 22L58 24M66 28L72 22M78 38L84 22M84 22L90 24M82 28L78 20", c.deep, 2.5) +
    dot(24, 64, 4, c.white) +
    line("M30 78V94M40 80V94M54 80V94M62 78V94", c.wood, 5) +
    line("M62 66L70 48", c.wood, 9) +
    oval(46, 70, 22, 13, c.wood) +
    oval(74, 44, 10, 8, c.wood) +
    dot(84, 46, 3, c.red) +
    dot(74, 42, 1.6, c.ink) +
    line("M62 56L72 60", c.red, 5),
  snowCabin: (c) =>
    dot(66, 22, 4, c.pale) +
    dot(71, 13, 3, c.pale) +
    box(62, 30, 8, 18, c.deep, 2) +
    box(24, 58, 52, 36, c.wood, 4) +
    shape("M16 60L50 30L84 60Z", c.white, 7) +
    box(44, 72, 12, 22, c.deep, 5) +
    box(28, 70, 10, 10, c.yellow, 2) +
    box(62, 70, 10, 10, c.yellow, 2),
  cocoa: (c) =>
    line("M40 38Q36 30 40 22M54 38Q50 30 54 22", c.pale, 3) +
    line("M68 60Q84 62 82 72Q80 82 68 82", c.main, 6) +
    box(28, 50, 40, 42, c.main, 8) +
    oval(48, 52, 18, 5, c.wood) +
    box(39, 45, 8, 7, c.white, 2) +
    box(50, 46, 8, 7, c.white, 2) +
    dot(48, 73, 5, c.white),
  snowGlobe: (c) =>
    shape("M28 94L32 78H68L72 94Z", c.deep, 3) +
    dot(50, 52, 30, c.pale) +
    shape("M24 66Q50 60 76 66Q72 80 50 82Q28 80 24 66Z", c.white, 1) +
    box(48, 68, 4, 7, c.wood) +
    shape("M40 68L50 42L60 68Z", c.main, 3) +
    dot(36, 46, 2, c.white) +
    dot(64, 42, 2, c.white) +
    dot(62, 58, 2, c.white) +
    dot(44, 32, 2, c.white) +
    line("M28 42Q32 30 42 25", c.white, 3),
  streetLamp: (c) =>
    box(47, 40, 6, 52, c.deep, 2) +
    box(40, 88, 20, 8, c.deep, 3) +
    shape("M38 40L42 22H58L62 40Z", c.yellow, 3) +
    shape("M36 22H64L50 10Z", c.deep, 3) +
    dot(50, 12, 5, c.white),
});

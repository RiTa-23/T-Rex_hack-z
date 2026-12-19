import { biome, box, dot, eyes, line, oval, ring, shape, star, turn } from "#/score/items/draw";

// 海。水色の場面に出る。
export const SEA = biome(150, 215, {
  turtle: (c) =>
    shape("M24 82L14 86L24 88Z", c.green, 2) +
    oval(84, 74, 9, 7, c.green) +
    oval(32, 88, 8, 6, c.green) +
    oval(68, 88, 8, 6, c.green) +
    shape("M24 80Q26 50 50 50Q74 50 76 80Z", c.main, 4) +
    dot(50, 66, 7, c.pale) +
    dot(36, 72, 4, c.pale) +
    dot(64, 72, 4, c.pale) +
    dot(87, 72, 1.6, c.ink),
  duck: (c) =>
    shape("M22 78L10 66L28 70Z", c.yellow, 3) +
    oval(48, 80, 28, 15, c.yellow) +
    dot(68, 56, 13, c.yellow) +
    oval(83, 58, 7, 3.5, c.orange) +
    dot(71, 53, 2, c.ink) +
    oval(44, 80, 13, 8, c.white),
  island: (c) =>
    line("M52 80Q48 60 52 44", c.wood, 5) +
    line("M52 44Q36 34 24 44M52 44Q68 34 80 44M52 44Q42 26 32 24M52 44Q62 26 72 24", c.green, 5) +
    dot(50, 48, 3.5, c.deep) +
    shape("M8 94Q50 62 92 94Z", c.yellow, 3),
  crab: (c) =>
    line("M30 84L20 92M34 88L28 96M70 84L80 92M66 88L72 96", c.red, 3) +
    line("M30 70Q20 62 22 52M70 70Q80 62 78 52", c.red, 5) +
    dot(22, 48, 8, c.red) +
    dot(78, 48, 8, c.red) +
    line("M43 62V54M57 62V54", c.red, 3) +
    oval(50, 76, 24, 16, c.red) +
    dot(43, 52, 3.5, c.white) +
    dot(57, 52, 3.5, c.white) +
    dot(43, 52, 1.6, c.ink) +
    dot(57, 52, 1.6, c.ink) +
    line("M44 80Q50 84 56 80", c.ink, 2),
  shell: (c) =>
    box(42, 84, 16, 10, c.main, 3) +
    shape("M50 90L18 60Q16 36 50 30Q84 36 82 60Z", c.pale, 5) +
    line("M50 88L30 48M50 88L42 38M50 88L58 38M50 88L70 48", c.main, 2.5),
  starfish: (c) =>
    star(50, 62, 32, 15, c.warm, 8) + eyes(c, 45, 55, 60) + line("M46 66Q50 69 54 66", c.ink, 1.8),
  fish: (c) =>
    dot(30, 92, 4, c.sky) +
    dot(46, 95, 3, c.sky) +
    dot(70, 92, 4, c.sky) +
    turn(
      -20,
      50,
      60,
      shape("M70 60L90 46V74Z", c.cool, 3) +
        oval(48, 60, 24, 15, c.main) +
        shape("M44 48L54 38L58 50Z", c.cool, 2) +
        line("M52 50Q56 60 52 70", c.pale, 2.5) +
        dot(34, 56, 2.2, c.ink),
    ),
  octopus: (c) =>
    line(
      "M30 66Q22 80 12 82M40 72Q36 88 28 94M50 74V94M60 72Q64 88 72 94M70 66Q78 80 88 82",
      c.main,
      7,
    ) +
    dot(50, 48, 26, c.main) +
    eyes(c, 42, 58, 48, 2.5) +
    line("M45 56Q50 60 55 56", c.ink, 2) +
    dot(35, 55, 3, c.red) +
    dot(65, 55, 3, c.red),
  sailboat: (c) =>
    line("M48 80V16", c.wood, 3) +
    shape("M48 16L60 20L48 24Z", c.red, 2) +
    shape("M54 26L82 68H54Z", c.white, 4) +
    shape("M42 36L20 68H42Z", c.pale, 4) +
    shape("M14 76H86L74 94H26Z", c.main, 5),
  buoy: (c) =>
    line("M42 60L50 36L58 60", c.deep, 3) +
    dot(50, 32, 6, c.yellow) +
    shape("M32 94Q30 66 40 60H60Q70 66 68 94Z", c.red, 4) +
    box(31, 74, 38, 8, c.white),
  lighthouse: (c) =>
    shape("M36 94L42 40H58L64 94Z", c.white, 3) +
    shape("M40.5 54H59.5L61 68H39Z", c.main, 1) +
    shape("M45 94V84a5 5 0 0 1 10 0V94Z", c.deep, 1) +
    box(40, 28, 20, 14, c.yellow, 2) +
    box(36, 40, 28, 5, c.deep, 2) +
    shape("M38 28L50 14L62 28Z", c.main, 4),
  bottle: (c) =>
    turn(
      20,
      50,
      70,
      box(44, 20, 12, 10, c.wood, 3) +
        box(43, 28, 14, 22, c.sky, 4) +
        box(34, 44, 32, 48, c.sky, 10) +
        box(40, 56, 20, 26, c.white, 3) +
        dot(50, 68, 3, c.red),
    ),
  anchor: (c) =>
    ring(50, 22, 6, c.main, 4) +
    line("M50 30V84", c.main, 6) +
    line("M36 44H64", c.main, 5) +
    line("M22 66Q26 88 50 88Q74 88 78 66", c.main, 6) +
    shape("M15 70L22 56L30 70Z", c.main, 2) +
    shape("M70 70L78 56L85 70Z", c.main, 2),
  dolphin: (c) =>
    dot(20, 92, 4, c.sky) +
    dot(34, 95, 3, c.sky) +
    shape("M20 72L6 62L8 82Z", c.main, 3) +
    shape("M48 42L58 26L62 44Z", c.main, 3) +
    shape("M14 72Q30 36 62 40Q82 44 92 60Q78 58 70 64Q50 80 30 76Q22 76 14 72Z", c.main, 3) +
    shape("M36 74Q58 74 74 62Q66 62 56 66Q46 70 36 74Z", c.pale, 2) +
    dot(74, 52, 2, c.ink),
  jellyfish: (c) =>
    line("M32 58Q28 72 32 84M44 58Q40 76 44 92M56 58Q60 76 56 92M68 58Q72 72 68 84", c.pale, 4) +
    shape("M22 58Q22 22 50 22Q78 22 78 58Z", c.main, 4) +
    dot(36, 36, 3, c.pale) +
    eyes(c, 43, 57, 46) +
    line("M46 52Q50 55 54 52", c.ink, 1.8),
  submarine: (c) =>
    line("M50 40V24H60", c.deep, 4) +
    shape("M16 62L8 56V86L16 80Z", c.deep, 2) +
    box(40, 38, 20, 20, c.main, 5) +
    box(16, 54, 68, 34, c.main, 17) +
    dot(34, 71, 6, c.yellow) +
    dot(52, 71, 6, c.yellow) +
    dot(70, 71, 6, c.yellow),
  whale: (c) =>
    line("M40 38V28M40 28Q34 20 30 24M40 28Q46 20 50 24", c.sky, 3) +
    shape("M78 66Q88 60 86 44L96 36L98 50Q94 66 84 76Z", c.main, 3) +
    shape("M10 70Q12 42 46 42Q80 42 84 66Q86 88 60 90H32Q12 90 10 70Z", c.main, 3) +
    shape("M14 78Q40 86 70 80Q66 90 56 90H32Q18 90 14 78Z", c.pale, 1) +
    dot(26, 64, 2.2, c.ink),
});

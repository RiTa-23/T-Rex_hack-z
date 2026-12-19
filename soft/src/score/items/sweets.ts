import { biome, box, dot, line, oval, ring, shape } from "#/score/items/draw";

// おかしの国。赤から桃色の場面に出る。
export const SWEETS = biome(315, 375, {
  jamJar: (c) =>
    box(28, 46, 44, 48, c.pale, 8) +
    box(30, 62, 40, 30, c.main, 6) +
    box(26, 38, 48, 12, c.deep, 4) +
    box(38, 66, 24, 14, c.white, 3) +
    dot(50, 73, 4, c.red),
  macarons: (c) =>
    [
      [74, 24, c.main],
      [52, 19, c.cool],
      [30, 14, c.warm],
    ]
      .map(
        ([y, w, fill]) =>
          box(50 - Number(w), Number(y), Number(w) * 2, 9, String(fill), 5) +
          box(52 - Number(w), Number(y) + 8, Number(w) * 2 - 4, 4, c.white, 2) +
          box(50 - Number(w), Number(y) + 11, Number(w) * 2, 9, String(fill), 5),
      )
      .join(""),
  teapot: (c) =>
    shape("M74 66Q90 62 88 46L82 46Q82 58 72 58Z", c.main, 3) +
    line("M26 60Q10 70 26 82", c.main, 5) +
    box(36, 88, 28, 7, c.deep, 3) +
    oval(50, 70, 28, 22, c.main) +
    oval(50, 49, 14, 5, c.deep) +
    dot(50, 43, 4, c.deep) +
    dot(50, 70, 5, c.white) +
    dot(40, 76, 3, c.pale) +
    dot(60, 76, 3, c.pale),
  gift: (c) =>
    box(24, 54, 52, 40, c.main, 4) +
    box(20, 46, 60, 12, c.cool, 4) +
    box(45, 46, 10, 48, c.pale) +
    dot(40, 40, 8, c.pale) +
    dot(60, 40, 8, c.pale) +
    dot(50, 42, 5, c.white),
  heartBalloon: (c) =>
    line("M50 62Q44 80 50 94", c.deep, 2) +
    shape("M50 62C20 42 28 16 50 30C72 16 80 42 50 62Z", c.main, 3) +
    oval(38, 33, 4, 6, c.pale),
  lollipop: (c) =>
    line("M50 60V94", c.wood, 4) +
    dot(50, 38, 24, c.main) +
    ring(50, 38, 13, c.pale, 6) +
    dot(50, 38, 5, c.pale),
  candy: (c) =>
    shape("M32 76L14 64V88Z", c.cool, 4) +
    shape("M68 76L86 64V88Z", c.cool, 4) +
    oval(50, 76, 20, 16, c.main) +
    line("M42 64Q48 76 42 88M54 62Q60 76 54 90", c.white, 3),
  cupcake: (c) =>
    shape("M30 64L36 94H64L70 64Z", c.warm, 4) +
    line("M42 68L44 92M50 68V92M58 68L56 92", c.white, 2) +
    box(26, 54, 48, 12, c.pale, 6) +
    dot(38, 52, 11, c.pale) +
    dot(62, 52, 11, c.pale) +
    dot(50, 42, 13, c.pale) +
    dot(50, 27, 6, c.red),
  shortcake: (c) =>
    box(22, 58, 56, 36, c.white, 4) +
    box(22, 72, 56, 6, c.main) +
    box(20, 50, 60, 12, c.pale, 6) +
    dot(50, 42, 8, c.red) +
    dot(30, 48, 4, c.white) +
    dot(70, 48, 4, c.white),
  strawberry: (c) =>
    shape("M50 94C24 80 20 56 32 46H68C80 56 76 80 50 94Z", c.red, 4) +
    shape("M34 46L42 36L50 44L58 36L66 46Z", c.green, 4) +
    dot(42, 60, 2, c.white) +
    dot(58, 60, 2, c.white) +
    dot(50, 70, 2, c.white) +
    dot(42, 78, 2, c.white) +
    dot(58, 78, 2, c.white),
  cherries: (c) =>
    line("M36 70Q40 40 56 28Q62 44 66 66", c.green, 3) +
    oval(64, 26, 9, 5, c.green) +
    dot(34, 78, 14, c.red) +
    dot(66, 76, 14, c.red) +
    dot(29, 73, 3, c.white) +
    dot(61, 71, 3, c.white),
  donut: (c) =>
    ring(50, 66, 19, c.wood, 20) +
    line("M31 62a19 19 0 0 1 38 0", c.main, 14) +
    dot(36, 54, 2, c.white) +
    dot(50, 46, 2, c.white) +
    dot(64, 54, 2, c.white) +
    dot(43, 49, 2, c.yellow) +
    dot(58, 49, 2, c.yellow),
  iceCream: (c) =>
    shape("M36 56L50 94L64 56Z", c.wood, 4) +
    dot(50, 46, 18, c.main) +
    dot(50, 26, 13, c.pale) +
    dot(50, 12, 5, c.red),
  cookieHouse: (c) =>
    box(26, 54, 48, 40, c.wood, 4) +
    shape("M20 56L50 28L80 56Z", c.main, 6) +
    dot(26, 58, 4, c.white) +
    dot(38, 58, 4, c.white) +
    dot(50, 58, 4, c.white) +
    dot(62, 58, 4, c.white) +
    dot(74, 58, 4, c.white) +
    box(44, 72, 12, 22, c.deep, 6) +
    dot(34, 74, 5, c.yellow) +
    dot(66, 74, 5, c.yellow) +
    dot(50, 26, 5, c.red),
  teacup: (c) =>
    line("M44 52Q40 46 44 40M56 52Q52 46 56 40", c.pale, 3) +
    oval(50, 92, 34, 5, c.deep) +
    line("M76 68Q90 70 76 82", c.pale, 5) +
    shape("M26 62H74Q74 90 50 90Q26 90 26 62Z", c.pale, 4) +
    line("M30 70H70", c.main, 3),
  pudding: (c) =>
    oval(50, 92, 36, 5, c.pale) +
    shape("M30 90L38 56H62L70 90Z", c.yellow, 5) +
    box(36, 50, 28, 10, c.wood, 5) +
    dot(50, 44, 7, c.white) +
    dot(50, 36, 5, c.red),
  candyCane: (c) =>
    line("M42 92V44a12 12 0 0 1 24 0v6", c.white, 12) +
    line("M37 84l10-6M37 68l10-6M37 52l10-6M44 36l8-6M58 33l8 4", c.main, 4),
});

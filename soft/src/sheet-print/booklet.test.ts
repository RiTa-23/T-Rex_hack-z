import { describe, expect, it } from "vite-plus/test";

import { bookletOf, type Panel } from "#/sheet-print/booklet";

// コマの中身を短い字にする。楽譜は並べるページの番号。
const names = (sheet: Panel[]) =>
  sheet.map(({ page }) => (page.kind === "score" ? page.pages.join("+") : page.kind));

describe("bookletOf", () => {
  it("下の段に裏表紙・表紙・1・2 ページ目、上の段に逆さまで後ろのページを置く", () => {
    const [sheet] = bookletOf(10);
    expect(names(sheet)).toEqual(["colophon", "8+9", "6+7", "4+5", "back", "cover", "0+1", "2+3"]);
    expect(sheet.map(({ flipped }) => flipped)).toEqual([
      true,
      true,
      true,
      true,
      false,
      false,
      false,
      false,
    ]);
  });

  it("楽譜が奇数ページなら最後は 1 つだけ並べ、あまったページは奥付の前を白にする", () => {
    const sheets = bookletOf(5);
    expect(sheets).toHaveLength(1);
    expect(names(sheets[0])).toEqual([
      "colophon",
      "blank",
      "blank",
      "4",
      "back",
      "cover",
      "0+1",
      "2+3",
    ]);
  });

  it("1 枚に入りきらなければ紙を足し、奥付と裏表紙は最後の紙に置く", () => {
    const sheets = bookletOf(11);
    expect(sheets).toHaveLength(2);
    expect(names(sheets[0])).toEqual(["10", "8+9", "6+7", "4+5", "blank", "cover", "0+1", "2+3"]);
    expect(names(sheets[1])).toEqual([
      "colophon",
      "blank",
      "blank",
      "blank",
      "back",
      "blank",
      "blank",
      "blank",
    ]);
  });

  it("楽譜がなくても 1 冊になる", () => {
    expect(names(bookletOf(0)[0])).toEqual([
      "colophon",
      "blank",
      "blank",
      "blank",
      "back",
      "cover",
      "blank",
      "blank",
    ]);
  });
});

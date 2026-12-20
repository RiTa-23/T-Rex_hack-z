// 楽譜を、紙を 8 つに折って作る本に割りつける。
//
// 紙は A4 を横に置いて、片面だけに刷る。横に 4 つ・縦に 2 つの 8 コマに折り、真ん中の折り目に切り込みを入れてたたむと、8 ページの本になる。
// 本の 1 ページには、楽譜を 2 ページぶん上下に並べる。最初が表紙、最後が裏表紙、そのひとつ前が奥付。
// 1 枚に入りきらなければ紙を足す。2 枚目からは、前の紙の本のうしろに重ねて 1 冊にする。あまったページは白のまま、奥付の前に置く。

/** 本の 1 ページ。score の pages は、上と下に並べる楽譜のページ (0 から数える)。下がなければ 1 つだけ。 */
export type BookPage =
  | { kind: "cover" }
  | { kind: "score"; pages: number[] }
  | { kind: "blank" }
  | { kind: "colophon" }
  | { kind: "back" };

/** 紙の上の 1 コマ。flipped なら、逆さまに刷る。 */
export type Panel = { page: BookPage; flipped: boolean };

/** 紙 1 枚のページの数と、本の 1 ページに並べる楽譜のページの数。 */
const PER_SHEET = 8;
const PER_PAGE = 2;

/** 紙 1 枚の 8 コマに、本の何ページ目 (その紙の中で 0 から) を置くか。上の段の左から右、下の段の左から右の順。上の段は逆さま。 */
const ORDER = [6, 5, 4, 3, 7, 0, 1, 2];

// 楽譜が scorePages ページのときの本を、紙ごとの 8 コマにして返す。コマは、上の段の左から右、下の段の左から右の順。
export function bookletOf(scorePages: number): Panel[][] {
  const scores: BookPage[] = [];
  for (let first = 0; first < scorePages; first += PER_PAGE) {
    const pages = [first, first + 1].filter((page) => page < scorePages);
    scores.push({ kind: "score", pages });
  }
  // 表紙・奥付・裏表紙の 3 ページを足して、紙の枚数を決める。
  const sheets = Math.max(1, Math.ceil((scores.length + 3) / PER_SHEET));
  const blanks = sheets * PER_SHEET - scores.length - 3;
  const book: BookPage[] = [
    { kind: "cover" },
    ...scores,
    ...Array.from({ length: blanks }, (): BookPage => ({ kind: "blank" })),
    { kind: "colophon" },
    { kind: "back" },
  ];
  return Array.from({ length: sheets }, (_, sheet) =>
    ORDER.map((page, index) => ({
      page: book[sheet * PER_SHEET + page],
      flipped: index < PER_SHEET / 2,
    })),
  );
}

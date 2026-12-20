// 演奏の記録を、QR に入れるためにできるだけ短く書く部品。
// 0 と 1 を 1 つずつ、どちらが出やすいかを覚えながら書く (算術符号)。出やすいほうは 1 ビットよりずっと短く済む。
// 出やすさは ctx (文脈の名前) ごとに覚える。書くときと読むときで、同じ順に同じ ctx を呼ぶ。

/** 書くときは value を書いてそのまま返し、読むときは value を見ずに読んだ値を返す。 */
export type Coder = {
  bit(ctx: string, value?: boolean): boolean;
  /** 0 以上 2 ** bits 未満の整数。値ごとの出やすさを覚える。 */
  tree(ctx: string, bits: number, value?: number): number;
  /** 0 以上の整数。小さいほど短い。 */
  count(ctx: string, value?: number): number;
  /** 正負のある整数。0 に近いほど短い。 */
  offset(ctx: string, value?: number): number;
  text(ctx: string, value?: string): string;
};

const ONE = 4096;
const TOP = 2 ** 24;
const WORD = 2 ** 32;
/** 出やすさを、直近の何回ぶんでならすか。 */
const MEMORY = 30;
/** count で読む桁の上限。記録でないものを読んだときに、止まらなくなるのを防ぐ。 */
const MAX_DIGITS = 31;
const MAX_TEXT = 500;

type Cell = { zero: number; seen: number };

function createCells() {
  const cells = new Map<string, Cell>();
  return (ctx: string) => {
    let cell = cells.get(ctx);
    if (!cell) cells.set(ctx, (cell = { zero: ONE / 2, seen: 0 }));
    return cell;
  };
}

function learn(cell: Cell, value: boolean) {
  const zero = cell.zero + Math.trunc(((value ? 0 : ONE) - cell.zero) / (cell.seen + 2));
  cell.zero = Math.min(ONE - 1, Math.max(1, zero));
  if (cell.seen < MEMORY) cell.seen++;
}

// bit だけを書けば、ほかは全部その上に作れる。
function coderOf(bit: Coder["bit"]): Coder {
  const tree = (ctx: string, bits: number, value?: number) => {
    let node = 1;
    for (let at = bits - 1; at >= 0; at--) {
      const one = bit(
        `${ctx}/${node}`,
        value === undefined ? undefined : ((value >> at) & 1) === 1,
      );
      node = node * 2 + (one ? 1 : 0);
    }
    return node - 2 ** bits;
  };
  // value + 1 の桁の数を 1 の並びで書き、いちばん上の桁を除いた残りを続ける。
  const count = (ctx: string, value?: number) => {
    const digits = value === undefined ? undefined : Math.floor(Math.log2(value + 1));
    let length = 0;
    while (bit(`${ctx}#${length}`, digits === undefined ? undefined : length < digits)) {
      if (++length > MAX_DIGITS) throw new Error("演奏の記録ではない");
    }
    let rest = 1;
    for (let at = length - 1; at >= 0; at--) {
      const from = value === undefined ? undefined : Math.floor((value + 1) / 2 ** at) % 2 === 1;
      // 上の 2 桁までは出やすさを覚える。その下はほぼでたらめなので、まとめる。
      const one = bit(`${ctx}=${length - at < 3 ? `${length}:${rest}` : ""}`, from);
      rest = rest * 2 + (one ? 1 : 0);
    }
    return rest - 1;
  };
  const offset = (ctx: string, value?: number) => {
    const folded = count(ctx, value === undefined ? undefined : Math.abs(value));
    if (folded === 0) return 0;
    return bit(`${ctx}-`, value === undefined ? undefined : value < 0) ? -folded : folded;
  };
  // 文字は UTF-16 の 1 単位ずつ、上の 8 ビットと下の 8 ビットに分けて書く。ひらがなやカタカナは、上がほとんど同じになる。
  const text = (ctx: string, value?: string) => {
    const length = count(`${ctx}n`, value?.length);
    if (length > MAX_TEXT) throw new Error("演奏の記録ではない");
    let result = "";
    let page = 0;
    for (let at = 0; at < length; at++) {
      const unit = value?.charCodeAt(at);
      page = tree(`${ctx}h${page}`, 8, unit === undefined ? undefined : unit >> 8);
      result += String.fromCharCode(
        page * 256 + tree(`${ctx}l${page}`, 8, unit === undefined ? undefined : unit & 255),
      );
    }
    return result;
  };
  return { bit, tree, count, offset, text };
}

/** 書くほう。書き終わったら finish でバイト列にする。 */
export function createWriter(): Coder & { finish(): Uint8Array<ArrayBuffer> } {
  const cellOf = createCells();
  const out: number[] = [];
  let low = 0;
  let range = WORD - 1;
  let cache = 0;
  let pending = 1;

  // low のいちばん上の 1 バイトを出す。くり上がりが下から来るかもしれないあいだ (0xff が続くあいだ) は、出さずに待つ。
  const shift = () => {
    if (low < 0xff000000 || low >= WORD) {
      const carry = low >= WORD ? 1 : 0;
      for (let byte = cache; pending > 0; pending--, byte = 0xff) out.push((byte + carry) & 255);
      cache = Math.floor(low / TOP) & 255;
    }
    pending++;
    low = (low % TOP) * 256;
  };

  const bit = (ctx: string, value?: boolean) => {
    if (value === undefined) throw new Error("書く値がない");
    const cell = cellOf(ctx);
    const bound = (range >>> 12) * cell.zero;
    if (value) {
      low += bound;
      range -= bound;
    } else range = bound;
    learn(cell, value);
    while (range < TOP) {
      range *= 256;
      shift();
    }
    return value;
  };

  return {
    ...coderOf(bit),
    finish: () => {
      // 残った幅の中から、うしろに 0 がいちばん長く続く値を選ぶ。うしろの 0 は書かなくてよい (読むほうが 0 で補う)。
      for (let unit = WORD; unit >= 1; unit /= 256) {
        const round = Math.ceil(low / unit) * unit;
        if (round < low + range) {
          low = round;
          break;
        }
      }
      for (let times = 0; times < 5; times++) shift();
      let end = out.length;
      while (end > 1 && out[end - 1] === 0) end--;
      // 最初の 1 バイトはいつも 0 なので書かない。
      return Uint8Array.from(out.slice(1, end));
    },
  };
}

/** 読むほう。 */
export function createReader(bytes: Uint8Array): Coder {
  const cellOf = createCells();
  let at = 0;
  const next = () => bytes[at++] ?? 0;
  let range = WORD - 1;
  let code = 0;
  for (let times = 0; times < 4; times++) code = code * 256 + next();

  return coderOf((ctx) => {
    const cell = cellOf(ctx);
    const bound = (range >>> 12) * cell.zero;
    const value = code >= bound;
    if (value) {
      code -= bound;
      range -= bound;
    } else range = bound;
    learn(cell, value);
    while (range < TOP) {
      range *= 256;
      code = code * 256 + next();
    }
    return value;
  });
}

// QR は、数字と英大文字といくつかの記号だけの文字列なら、1 文字を 5.5 ビットで入れられる。
// そのうち URL のパスにそのまま書ける 41 字を使い、2 バイトを 3 文字にする。
const LETTERS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ$*+-:";
const BASE = LETTERS.length;

export function toLetters(bytes: Uint8Array): string {
  let text = "";
  for (let at = 0; at < bytes.length; at += 2) {
    const single = at + 1 === bytes.length;
    let value = single ? bytes[at] : bytes[at] * 256 + bytes[at + 1];
    for (let times = single ? 2 : 3; times > 0; times--) {
      text += LETTERS[value % BASE];
      value = Math.floor(value / BASE);
    }
  }
  return text;
}

/** toLetters の逆。その字でない文字があれば例外を投げる。 */
export function fromLetters(text: string): Uint8Array<ArrayBuffer> {
  const bytes: number[] = [];
  for (let at = 0; at < text.length; at += 3) {
    const part = text.slice(at, at + 3);
    let value = 0;
    for (let index = part.length - 1; index >= 0; index--) {
      const digit = LETTERS.indexOf(part[index]);
      if (digit < 0) throw new Error("演奏の記録ではない");
      value = value * BASE + digit;
    }
    if (part.length === 1 || value >= (part.length === 2 ? 256 : 65536)) {
      throw new Error("演奏の記録ではない");
    }
    if (part.length === 3) bytes.push(value >> 8);
    bytes.push(value & 255);
  }
  return Uint8Array.from(bytes);
}

// 音楽 CD の TOC (どのトラックがどこから始まるか) を読み、MusicBrainz の Disc ID を作る。
// Disc ID は CD ごとに決まる名前で、MusicBrainz でアルバムを探す鍵になる (disc-info.ts)。
//
// TOC は次の順で探す。
// 1. Mac の音楽 CD のフォルダにある隠しファイル .TOC.plist。CD に書いてある TOC がそのまま入っている。
// 2. それが読めなければ、各トラックの AIFF の長さから組み立てる。曲と曲のすき間がずれることがあるが、
//    MusicBrainz は少しずれた TOC でも探せる。

/**
 * MusicBrainz の書き方の TOC。offsets は各トラックの頭の位置で、leadout は最後のトラックの終わり。
 * 位置の単位はセクタ (1/75 秒)。CD の頭の 2 秒 (150 セクタ) を含めて数える。
 */
export type Toc = { first: number; last: number; leadout: number; offsets: number[] };

/** CD の 1 セクタに入る、1 チャンネルあたりのサンプル数 (44.1kHz で 1/75 秒)。 */
export const SAMPLES_PER_SECTOR = 588;
/** CD の頭にある、曲の入らない 2 秒。 */
const LEAD_IN = 150;
/** 音楽と、そのあとのデータのセッションのあいだのすき間 (CD-Extra)。MusicBrainz はこれを引いて終わりとみなす。 */
const SESSION_GAP = 11_400;

/** TOC を MusicBrainz の検索の toc= に書く形にする ("1 12 198592 150 15363 …" を + でつなぐ)。 */
export function tocParam({ first, last, leadout, offsets }: Toc): string {
  return [first, last, leadout, ...offsets].join("+");
}

/** MusicBrainz の Disc ID。TOC を決まった形の文字列にして SHA-1 を取り、URL に書ける base64 にする。 */
export async function discIdOf({ first, last, leadout, offsets }: Toc): Promise<string> {
  const hex = (value: number, width: number) =>
    value.toString(16).toUpperCase().padStart(width, "0");
  let text = hex(first, 2) + hex(last, 2) + hex(leadout, 8);
  // トラックは 99 個ぶんの欄があり、ないトラックは 0 で埋める。
  for (let track = 1; track <= 99; track++) {
    const at = track - first;
    text += hex(at >= 0 && at < offsets.length ? offsets[at] : 0, 8);
  }
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text)),
  );
  return btoa(String.fromCharCode(...digest))
    .replaceAll("+", ".")
    .replaceAll("/", "_")
    .replaceAll("=", "-");
}

/** 各トラックの長さ (1 チャンネルあたりのサンプル数) から、すき間なく並べた TOC を作る。 */
export function tocOfLengths(frames: number[]): Toc | undefined {
  if (frames.length === 0 || frames.length > 99) return undefined;
  const offsets: number[] = [];
  let at = LEAD_IN;
  for (const count of frames) {
    offsets.push(at);
    at += Math.round(count / SAMPLES_PER_SECTOR);
  }
  return { first: 1, last: frames.length, leadout: at, offsets };
}

/** .TOC.plist の中身から TOC を読む。読めなければ undefined。 */
export function tocOfPlist(xml: string): Toc | undefined {
  let root: PlistValue;
  try {
    root = parsePlist(xml);
  } catch {
    return undefined;
  }
  if (!isDict(root)) return undefined;
  // CD に書いてある TOC そのもの (READ TOC の形式 2) があれば、それを使う。いちばん確か。
  const raw = root["Format 0x02 TOC Data"];
  const fromRaw = raw instanceof Uint8Array ? tocOfRaw(raw) : undefined;
  return fromRaw ?? tocOfSessions(root.Sessions);
}

/** トラックの頭。data はデータのトラック (CD-Extra のおまけなど) か。 */
type TrackStart = { track: number; offset: number; data: boolean; session: number };

/** トラックの頭の並びと、最初のセッションの終わりから TOC を作る。音のトラックだけを数える。 */
function tocOfStarts(starts: TrackStart[], firstLeadout: number | undefined): Toc | undefined {
  const sorted = [...starts].sort((a, b) => a.track - b.track);
  const audio = sorted.filter((start) => !start.data);
  if (audio.length === 0 || firstLeadout === undefined) return undefined;
  const first = audio[0].track;
  const last = audio[audio.length - 1].track;
  // トラック番号が飛んでいたら、Disc ID が作れない。
  if (last - first + 1 !== audio.length) return undefined;
  // 音のあとにデータのトラックがあれば (CD-Extra)、そこからすき間を引いたところを終わりとみなす。
  const dataAfter = sorted.find((start) => start.data && start.track > last);
  const leadout = dataAfter ? dataAfter.offset - SESSION_GAP : firstLeadout;
  return { first, last, leadout, offsets: audio.map((start) => start.offset) };
}

/**
 * CD に書いてある TOC (READ TOC の形式 2) を読む。11 バイトずつ並び、point が 1〜99 ならトラックの頭、
 * 0xA2 ならセッションの終わり。位置は分・秒・フレームで書いてあり、2 秒の頭を含む。
 */
export function tocOfRaw(bytes: Uint8Array): Toc | undefined {
  // 頭に 4 バイトの見出し (長さと、セッションの番号) が付いていることがある。
  const headed = bytes.length >= 4 && ((bytes[0] << 8) | bytes[1]) === bytes.length - 2;
  const from = headed ? 4 : 0;
  if ((bytes.length - from) % 11 !== 0) return undefined;
  const starts: TrackStart[] = [];
  const leadouts = new Map<number, number>();
  for (let at = from; at + 11 <= bytes.length; at += 11) {
    const session = bytes[at];
    const control = bytes[at + 1] & 0x0f;
    const point = bytes[at + 3];
    const offset = (bytes[at + 8] * 60 + bytes[at + 9]) * 75 + bytes[at + 10];
    if (point >= 1 && point <= 99) {
      starts.push({ track: point, offset, data: (control & 0x04) !== 0, session });
    } else if (point === 0xa2) {
      leadouts.set(session, offset);
    }
  }
  const firstSession = Math.min(...starts.map((start) => start.session));
  return tocOfStarts(starts, leadouts.get(firstSession));
}

// .TOC.plist の Sessions。Start Block と Leadout Block は 2 秒の頭を含まない位置なので、150 を足す。
function tocOfSessions(sessions: PlistValue | undefined): Toc | undefined {
  if (!Array.isArray(sessions)) return undefined;
  const starts: TrackStart[] = [];
  let firstLeadout: number | undefined;
  for (const session of sessions) {
    if (!isDict(session)) continue;
    const number = numberOf(session["Session Number"]) ?? 1;
    const leadout = numberOf(session["Leadout Block"]);
    if (firstLeadout === undefined && leadout !== undefined) firstLeadout = leadout + LEAD_IN;
    const tracks = session["Track Array"];
    if (!Array.isArray(tracks)) continue;
    for (const track of tracks) {
      if (!isDict(track)) continue;
      const point = numberOf(track.Point);
      const block = numberOf(track["Start Block"]);
      if (point === undefined || block === undefined || point < 1 || point > 99) continue;
      starts.push({
        track: point,
        offset: block + LEAD_IN,
        data: track.Data === true,
        session: number,
      });
    }
  }
  return tocOfStarts(starts, firstLeadout);
}

// ---- plist (XML) の読み取り ----
// .TOC.plist を読むだけの小さなもの。DOMParser はテスト (Node) にないので、自前で読む。

export type PlistValue =
  | string
  | number
  | boolean
  | Uint8Array
  | PlistValue[]
  | { [key: string]: PlistValue };

type Token = { tag: string; closing: boolean; empty: boolean; text: string };

/** plist の XML を値にする。形がおかしければエラーにする。 */
export function parsePlist(xml: string): PlistValue {
  const tokens: Token[] = [];
  const pattern = /<(\/?)([A-Za-z]+)[^>]*?(\/?)>([^<]*)/g;
  // <?xml …?> と <!DOCTYPE …> は読み飛ばす (英字で始まらないので、上の形に当たらない)。
  for (const match of xml.matchAll(pattern)) {
    tokens.push({
      closing: match[1] === "/",
      tag: match[2],
      empty: match[3] === "/",
      text: match[4],
    });
  }
  let at = 0;
  const next = (): Token => {
    const token = tokens[at++];
    if (!token) throw new Error("plist が途中で終わっています");
    return token;
  };
  const close = (tag: string) => {
    const token = next();
    if (!token.closing || token.tag !== tag) throw new Error(`</${tag}> がありません`);
  };
  const value = (): PlistValue => {
    const token = next();
    if (token.closing) throw new Error(`思わぬ </${token.tag}> があります`);
    switch (token.tag) {
      case "plist": {
        const inner = value();
        close("plist");
        return inner;
      }
      case "true":
      case "false":
        if (!token.empty) close(token.tag);
        return token.tag === "true";
      case "integer":
      case "real":
        if (token.empty) throw new Error("数がありません");
        close(token.tag);
        return Number(token.text.trim());
      case "string":
      case "date":
        if (token.empty) return "";
        close(token.tag);
        return unescapeXml(token.text);
      case "data":
        if (token.empty) return new Uint8Array();
        close("data");
        return Uint8Array.from(atob(token.text.replace(/\s+/g, "")), (char) => char.charCodeAt(0));
      case "array": {
        const list: PlistValue[] = [];
        if (token.empty) return list;
        while (!(tokens[at]?.closing && tokens[at].tag === "array")) list.push(value());
        close("array");
        return list;
      }
      case "dict": {
        const dict: Record<string, PlistValue> = {};
        if (token.empty) return dict;
        while (!(tokens[at]?.closing && tokens[at].tag === "dict")) {
          const key = next();
          if (key.tag !== "key" || key.closing) throw new Error("<key> がありません");
          close("key");
          dict[unescapeXml(key.text)] = value();
        }
        close("dict");
        return dict;
      }
      default:
        throw new Error(`<${token.tag}> は読めません`);
    }
  };
  return value();
}

function unescapeXml(text: string): string {
  return text
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&amp;", "&");
}

function isDict(value: PlistValue | undefined): value is Record<string, PlistValue> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Uint8Array)
  );
}

function numberOf(value: PlistValue | undefined): number | undefined {
  return typeof value === "number" && Number.isFinite(value) ? value : undefined;
}

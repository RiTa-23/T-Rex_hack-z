import { defaultStringifySearch } from "@tanstack/react-router";
import { ULTRASONIC } from "#/config";
import { ultrasonicParam } from "#/ultrasonic/mode";

// 応援の部屋の名前。ゲーム画面 (/play) ごとに別の部屋を作り、QR でスマホを同じ部屋に呼ぶ。
// 部屋が同じだと、スマホの応援がその部屋につながっているすべてのゲーム画面に届いてしまう。
export type RoomSearch = { room?: string };

export function readRoom(search: Record<string, unknown>): RoomSearch {
  // ?room=1 のような数字は、ルーターが数値として読む。
  const room = typeof search.room === "number" ? String(search.room) : search.room;
  return typeof room === "string" && /^[\w-]{1,32}$/.test(room) ? { room } : {};
}

const LETTERS = "abcdefghijklmnopqrstuvwxyz";
const ROOM_CHARS = `${LETTERS}0123456789`;
// 26 × 36⁵ で約 15 億通り。困るのは同じ時間に遊んでいる画面どうしが被るときだけで、
// 10 画面が同時に遊んでも被る確率は 3000 万回に 1 回ほど。
// 7 文字までなら QR のマスの数が部屋なしの URL と変わらない (本番の URL で 33 マス)。
const ROOM_LENGTH = 6;

/** 新しい部屋の名前を、ランダムに作る。 */
export function createRoomName(): string {
  // 先頭は英字にする。ルーターは ?room= の値を JSON として読めれば読むので、
  // 1e0001 のような名前だと、QR から開いたスマホでは数の 10 になり、別の部屋に入ってしまう。
  return randomChars(LETTERS, 1) + randomChars(ROOM_CHARS, ROOM_LENGTH - 1);
}

function randomChars(chars: string, length: number): string {
  // 256 は文字の数で割り切れないので、偏らないよう割り切れる範囲を超えた値は捨てて引き直す。
  const limit = 256 - (256 % chars.length);
  let result = "";
  while (result.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length))) {
      if (byte < limit && result.length < length) result += chars[byte % chars.length];
    }
  }
  return result;
}

/**
 * 観客がスマホで開くページの URL。ultrasonic なら、スマホも超音波モードにする (音で遅れを測る)。
 * 設定どおりなら ?ultrasonic= は付けず、違うときだけ付ける。
 */
export function cheerUrl(
  origin: string,
  room: string,
  ultrasonic: boolean = ULTRASONIC.enabled,
): string {
  // ルーターと同じ方法で URL にする。1e0001 や true のように JSON として読める名前だけが "" で囲まれ、
  // スマホでも同じ文字列として読める。ほかの名前はそのまま入るので、QR は細かくならない。
  // ?ultrasonic= はルーターが書き直すのと同じ形 (true / false) にして、開いたときに URL が書き換わらないようにする。
  const search = { room, ...ultrasonicParam(ultrasonic) };
  return `${origin}/cheer${defaultStringifySearch(search)}`;
}

/**
 * 参加用の QR (/join) に入れる URL。部屋を指定しないので、いつでも同じ URL になり、壁やチラシに貼っておける。
 * 開いたスマホは「おとで さがす」で、そのとき近くで鳴っているゲーム画面の部屋に入る。
 * ?ultrasonic= は cheerUrl と同じく、設定と違うときだけ付ける。
 */
export function joinUrl(origin: string, ultrasonic: boolean = ULTRASONIC.enabled): string {
  return `${origin}/cheer${defaultStringifySearch(ultrasonicParam(ultrasonic))}`;
}

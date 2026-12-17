// 応援の部屋の名前。ゲーム画面 (/play) ごとに別の部屋を作り、QR でスマホを同じ部屋に呼ぶ。
// 部屋が同じだと、スマホの応援がその部屋につながっているすべてのゲーム画面に届いてしまう。
export type RoomSearch = { room?: string };

export function readRoom(search: Record<string, unknown>): RoomSearch {
  // ?room=1 のような数字は、ルーターが数値として読む。
  const room = typeof search.room === "number" ? String(search.room) : search.room;
  return typeof room === "string" && /^[\w-]{1,32}$/.test(room) ? { room } : {};
}

const ROOM_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
// 36 種類 × 6 文字で約 22 億通り。困るのは同じ時間に遊んでいる画面どうしが被るときだけで、
// 10 画面が同時に遊んでも被る確率は 5000 万回に 1 回ほど。
// 7 文字までなら QR のマスの数が部屋なしの URL と変わらない (本番の URL で 33 マス)。
const ROOM_LENGTH = 6;

/** 新しい部屋の名前を、ランダムに作る。 */
export function createRoomName(): string {
  // 256 は 36 で割り切れないので、偏らないよう 252 (36 の倍数) 以上の値は捨てて引き直す。
  const limit = 256 - (256 % ROOM_CHARS.length);
  let name = "";
  while (name.length < ROOM_LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(ROOM_LENGTH))) {
      if (byte < limit && name.length < ROOM_LENGTH) name += ROOM_CHARS[byte % ROOM_CHARS.length];
    }
  }
  return name;
}

/** 観客がスマホで開くページの URL。 */
export function cheerUrl(origin: string, room: string): string {
  return `${origin}/cheer?room=${room}`;
}

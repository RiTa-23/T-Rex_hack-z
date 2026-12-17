import { CHEER } from "#/config";

// 応援の部屋の名前。?room= で分けられる。本番は何も付けず、全員が同じ部屋に入る。
// 開発中に、ほかの人の画面と混ざらないようにするためのもの。
export type RoomSearch = { room?: string };

export function readRoom(search: Record<string, unknown>): RoomSearch {
  // ?room=1 のような数字は、ルーターが数値として読む。
  const room = typeof search.room === "number" ? String(search.room) : search.room;
  return typeof room === "string" && /^[\w-]{1,32}$/.test(room) ? { room } : {};
}

export function roomName({ room }: RoomSearch): string {
  return room ?? CHEER.defaultRoom;
}

/** 観客がスマホで開くページの URL。QR を粗くして読み取りやすくするため、決まった部屋なら room を省く。 */
export function cheerUrl(origin: string, room: string): string {
  return `${origin}/cheer${room === CHEER.defaultRoom ? "" : `?room=${room}`}`;
}

import { readQr } from "#/cheer/qr-mode";
import { readRoom } from "#/cheer/room-name";
import { readUltrasonic } from "#/ultrasonic/mode";

// 結果が消えても、同じ部屋と設定で曲選択に戻れるよう URL に残す。
export function readResultSearch(search: Record<string, unknown>) {
  return {
    ...readRoom(search),
    ...readQr(search),
    ...readUltrasonic(search),
    mySong: search.mySong === true || search.mySong === 1 || search.mySong === "1",
  };
}

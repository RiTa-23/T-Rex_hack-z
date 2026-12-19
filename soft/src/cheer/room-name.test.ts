import { defaultParseSearch, defaultStringifySearch } from "@tanstack/react-router";
import { expect, it } from "vite-plus/test";

import { cheerUrl, createRoomName, readRoom } from "#/cheer/room-name";
import { ULTRASONIC } from "#/config";
import { isUltrasonicOn, readUltrasonic } from "#/ultrasonic/mode";

it("部屋の名前は、英字で始まる英小文字と数字の 6 文字", () => {
  for (let i = 0; i < 1000; i++) expect(createRoomName()).toMatch(/^[a-z][a-z0-9]{5}$/);
});

it("作った部屋の名前は、ゲーム画面の URL でも QR の URL でも、同じ文字列として読める", () => {
  for (let i = 0; i < 1000; i++) {
    const room = createRoomName();
    // ゲーム画面: /play にリダイレクトするときは、ルーターが URL を作る。
    expect(readRoom(defaultParseSearch(defaultStringifySearch({ room })))).toEqual({ room });
    // スマホ: QR の URL は cheerUrl が作る。
    const url = new URL(cheerUrl("https://example.com", room));
    expect(readRoom(defaultParseSearch(url.search))).toEqual({ room });
  }
});

it("部屋の名前は、作るたびに変わる", () => {
  const rooms = new Set(Array.from({ length: 100 }, createRoomName));
  expect(rooms.size).toBe(100);
});

it("?room= で部屋を指定できる", () => {
  expect(readRoom({ room: "rita-dev" })).toEqual({ room: "rita-dev" });
  expect(readRoom({ room: 1 })).toEqual({ room: "1" });
  expect(readRoom({})).toEqual({});
});

it("使えない文字や長すぎる名前は、指定がないものとして扱う", () => {
  expect(readRoom({ room: "a/b" })).toEqual({});
  expect(readRoom({ room: "a".repeat(33) })).toEqual({});
});

it("応援のページの URL は、ゲーム画面と同じ部屋を指す", () => {
  expect(cheerUrl("https://example.com", "ab12cd")).toBe("https://example.com/cheer?room=ab12cd");
});

it("QR の URL は、超音波モードが設定どおりなら ?ultrasonic= を付けず、違うときだけ付ける", () => {
  for (const ultrasonic of [true, false]) {
    const url = new URL(cheerUrl("https://example.com", "ab12cd", ultrasonic));
    const expected = ultrasonic === ULTRASONIC.enabled ? null : String(ultrasonic);
    expect(url.searchParams.get("ultrasonic")).toBe(expected);
    // スマホは、ゲーム画面と同じモードになる。
    expect(isUltrasonicOn(readUltrasonic(defaultParseSearch(url.search)))).toBe(ultrasonic);
  }
});

it("数として読める名前を指定しても、QR から開いたスマホは同じ部屋に入る", () => {
  for (const room of ["1e0001", "123456", "9e9999", "1"]) {
    // ゲーム画面: /play?room=%221e0001%22 のように "" で囲んで指定したとき。
    expect(readRoom(defaultParseSearch(defaultStringifySearch({ room })))).toEqual({ room });
    const url = new URL(cheerUrl("https://example.com", room));
    expect(readRoom(defaultParseSearch(url.search))).toEqual({ room });
  }
});

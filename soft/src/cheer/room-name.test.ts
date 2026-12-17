import { expect, it } from "vite-plus/test";

import { cheerUrl, createRoomName, readRoom } from "#/cheer/room-name";

it("部屋の名前は、英小文字と数字の 6 文字で、?room= として読める", () => {
  for (let i = 0; i < 100; i++) {
    const room = createRoomName();
    expect(room).toMatch(/^[a-z0-9]{6}$/);
    expect(readRoom({ room })).toEqual({ room });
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

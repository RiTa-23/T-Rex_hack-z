import { expect, it } from "vite-plus/test";

import { readRoom, roomName } from "#/cheer/room-name";

it("部屋を指定しなければ、決まった部屋に入る", () => {
  expect(roomName(readRoom({}))).toBe("main");
});

it("?room= で部屋を分けられる", () => {
  expect(roomName(readRoom({ room: "rita-dev" }))).toBe("rita-dev");
  expect(roomName(readRoom({ room: 1 }))).toBe("1");
});

it("使えない文字や長すぎる名前は、指定がないものとして扱う", () => {
  expect(readRoom({ room: "a/b" })).toEqual({});
  expect(readRoom({ room: "a".repeat(33) })).toEqual({});
});

import { defaultParseSearch } from "@tanstack/react-router";
import { encode } from "uqr";
import { expect, it } from "vite-plus/test";

import { qrModules, qrPath } from "#/cheer/qr";
import { joinUrl, readRoom } from "#/cheer/room-name";
import { ULTRASONIC } from "#/config";
import { isUltrasonicOn, readUltrasonic } from "#/ultrasonic/mode";

it("参加用の URL は部屋を含まず、設定どおりなら /cheer だけ", () => {
  expect(joinUrl("https://example.com")).toBe("https://example.com/cheer");
  const url = new URL(joinUrl("https://example.com"));
  expect(readRoom(defaultParseSearch(url.search))).toEqual({});
});

it("参加用の URL は、超音波モードが設定と違うときだけ ?ultrasonic= を付ける", () => {
  for (const ultrasonic of [true, false]) {
    const url = new URL(joinUrl("https://example.com", ultrasonic));
    const expected = ultrasonic === ULTRASONIC.enabled ? null : String(ultrasonic);
    expect(url.searchParams.get("ultrasonic")).toBe(expected);
    expect(isUltrasonicOn(readUltrasonic(defaultParseSearch(url.search)))).toBe(ultrasonic);
    expect(readRoom(defaultParseSearch(url.search))).toEqual({});
  }
});

it("QR のマスは、まわりに 4 マスの余白を空けて作る", () => {
  const { data, size } = qrModules("https://example.com/cheer");
  expect(data).toHaveLength(size);
  for (const edge of [data[0], data[3], data[size - 1], data.map((line) => line[0])]) {
    expect(edge.every((dark) => !dark)).toBe(true);
  }
  expect(qrModules("https://example.com/cheer")).toEqual(
    (({ data, size }) => ({ data, size }))(
      encode("https://example.com/cheer", { ecc: "M", border: 4 }),
    ),
  );
});

it("SVG の path は、黒いマスをちょうど塗る", () => {
  const modules = qrModules("https://example.com/cheer");
  // path の長方形を 1 マスずつに戻して、元のマスと同じになるか確かめる。
  const painted = modules.data.map((line) => line.map(() => false));
  for (const [, x, y, w] of qrPath(modules).matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let i = 0; i < Number(w); i++) painted[Number(y)][Number(x) + i] = true;
  }
  expect(painted).toEqual(modules.data);
});

it("SVG の path は、横に続く黒いマスを 1 本にまとめる", () => {
  expect(qrPath({ data: [[false, true, true, false, true]], size: 5 })).toBe(
    "M1 0h2v1h-2zM4 0h1v1h-1z",
  );
});

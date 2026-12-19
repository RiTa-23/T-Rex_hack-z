import { describe, expect, it } from "vite-plus/test";

import { cddbDiscId, parseQuery, parseRead, queryCommand, readCommand } from "#/my-songs/cddb";
import type { Toc } from "#/my-songs/disc-toc";

// libdiscid のテストにある CD。15 曲。CDDB の Disc ID は b60d770f。
const SAMPLE: Toc = {
  first: 1,
  last: 15,
  leadout: 258_725,
  offsets: [
    150, 17_510, 33_275, 45_910, 57_805, 78_310, 94_650, 109_580, 132_010, 149_160, 165_115,
    177_710, 203_325, 215_555, 235_590,
  ],
};

describe("CDDB の Disc ID", () => {
  it("libdiscid と同じ Disc ID を作る", () => {
    expect(cddbDiscId(SAMPLE)).toBe("b60d770f");
  });

  it("問い合わせのことば", () => {
    const toc: Toc = { first: 1, last: 2, leadout: 30_000, offsets: [150, 15_000] };
    expect(queryCommand(toc)).toBe(`cddb query ${cddbDiscId(toc)} 2 150 15000 400`);
    expect(readCommand({ category: "rock", discId: "0a0b0c0d", title: "" })).toBe(
      "cddb read rock 0a0b0c0d",
    );
  });
});

describe("cddb query の答え", () => {
  it("ぴったり 1 件 (200)", () => {
    expect(parseQuery("200 rock b60d770f Artist / Album\r\n")).toEqual([
      { category: "rock", discId: "b60d770f", title: "Artist / Album" },
    ]);
  });

  it("何件か (210 / 211) は、. までの行を読む", () => {
    const text = [
      "211 Found inexact matches, list follows (until terminating `.')",
      "misc b60d770f あ / い",
      "jpop b60d7710 う / え",
      ".",
      "",
    ].join("\r\n");
    expect(parseQuery(text).map(({ category }) => category)).toEqual(["misc", "jpop"]);
  });

  it("見つからない (202)", () => {
    expect(parseQuery("202 No match for disc ID b60d770f.\r\n")).toEqual([]);
  });
});

describe("cddb read の答え", () => {
  it("アーティスト・アルバム・曲の名前を読み、分かれた行はつなげる", () => {
    const text = [
      "210 misc b60d770f CD database entry follows (until terminating `.')",
      "# xmcd",
      "DISCID=b60d770f",
      "DTITLE=すてきな バンド / はじめての",
      "DTITLE=アルバム",
      "TTITLE0=いちばん",
      "TTITLE1=にば",
      "TTITLE1=ん",
      "EXTD=",
      ".",
    ].join("\r\n");
    expect(parseRead(text)).toEqual({
      artist: "すてきな バンド",
      album: "はじめてのアルバム",
      tracks: ["いちばん", "にばん"],
    });
  });

  it("/ がなければ、アーティストとアルバムを同じにする", () => {
    expect(parseRead("210 misc x\nDTITLE=ひとつ\n.")?.artist).toBe("ひとつ");
  });

  it("210 でなければ undefined", () => {
    expect(parseRead("401 misc b60d770f No such CD entry in database.")).toBeUndefined();
  });
});

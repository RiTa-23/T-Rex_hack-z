import { describe, expect, it } from "vite-plus/test";

import {
  discIdOf,
  parsePlist,
  tocOfLengths,
  tocOfPlist,
  tocOfRaw,
  tocParam,
  type Toc,
} from "#/my-songs/disc-toc";

// libdiscid のテストにある CD。15 曲。
const SAMPLE: Toc = {
  first: 1,
  last: 15,
  leadout: 258_725,
  offsets: [
    150, 17_510, 33_275, 45_910, 57_805, 78_310, 94_650, 109_580, 132_010, 149_160, 165_115,
    177_710, 203_325, 215_555, 235_590,
  ],
};

/** 位置 (2 秒の頭を含むセクタ) を、分・秒・フレームにする。 */
function msf(offset: number): [number, number, number] {
  return [Math.floor(offset / 75 / 60), Math.floor(offset / 75) % 60, offset % 75];
}

/** READ TOC の形式 2 の 1 件 (11 バイト)。 */
function descriptor(session: number, point: number, offset: number, data = false): number[] {
  return [session, 0x10 | (data ? 0x04 : 0), 0, point, 0, 0, 0, 0, ...msf(offset)];
}

function plistOf(body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">${body}</plist>`;
}

describe("Disc ID", () => {
  it("MusicBrainz と同じ Disc ID を作る", async () => {
    expect(await discIdOf(SAMPLE)).toBe("TqvKjMu7dMliSfmVEBtrL7sBSno-");
  });

  it("検索に書く TOC", () => {
    expect(tocParam({ first: 1, last: 2, leadout: 300, offsets: [150, 200] })).toBe(
      "1+2+300+150+200",
    );
  });
});

describe("トラックの長さから TOC を作る", () => {
  it("2 秒の頭から、長さをすき間なく並べる", () => {
    expect(tocOfLengths([588 * 100, 588 * 50])).toEqual({
      first: 1,
      last: 2,
      leadout: 300,
      offsets: [150, 250],
    });
  });

  it("曲がなければ作らない", () => {
    expect(tocOfLengths([])).toBeUndefined();
  });
});

describe("CD に書いてある TOC を読む", () => {
  it("トラックの頭と終わりを読む", () => {
    const bytes = new Uint8Array([
      ...descriptor(1, 0xa0, 0),
      ...descriptor(1, 1, 150),
      ...descriptor(1, 2, 20_000),
      ...descriptor(1, 0xa2, 40_000),
    ]);
    expect(tocOfRaw(bytes)).toEqual({ first: 1, last: 2, leadout: 40_000, offsets: [150, 20_000] });
  });

  it("頭に見出しが付いていても読む", () => {
    const body = [...descriptor(1, 1, 150), ...descriptor(1, 0xa2, 9000)];
    const length = body.length + 2;
    const bytes = new Uint8Array([length >> 8, length & 255, 1, 1, ...body]);
    expect(tocOfRaw(bytes)?.leadout).toBe(9000);
  });

  it("CD-Extra のデータのトラックは数えず、終わりをずらす", () => {
    const bytes = new Uint8Array([
      ...descriptor(1, 1, 150),
      ...descriptor(1, 2, 20_000),
      ...descriptor(1, 0xa2, 40_000),
      ...descriptor(2, 3, 52_000, true),
      ...descriptor(2, 0xa2, 60_000),
    ]);
    expect(tocOfRaw(bytes)).toEqual({ first: 1, last: 2, leadout: 40_600, offsets: [150, 20_000] });
  });
});

describe(".TOC.plist を読む", () => {
  it("TOC のデータがあれば、それを使う", () => {
    const raw = new Uint8Array([
      ...descriptor(1, 1, 150),
      ...descriptor(1, 2, 20_000),
      ...descriptor(1, 0xa2, 40_000),
    ]);
    const xml = plistOf(`<dict>
      <key>Format 0x02 TOC Data</key>
      <data>${btoa(String.fromCharCode(...raw))}</data>
    </dict>`);
    expect(tocOfPlist(xml)).toEqual({ first: 1, last: 2, leadout: 40_000, offsets: [150, 20_000] });
  });

  it("なければ Sessions を読む", () => {
    const track = (point: number, block: number) => `<dict>
      <key>Data</key><false/>
      <key>Point</key><integer>${point}</integer>
      <key>Start Block</key><integer>${block}</integer>
    </dict>`;
    const xml = plistOf(`<dict>
      <key>Sessions</key>
      <array><dict>
        <key>First Track</key><integer>1</integer>
        <key>Last Track</key><integer>2</integer>
        <key>Leadout Block</key><integer>39850</integer>
        <key>Session Number</key><integer>1</integer>
        <key>Track Array</key>
        <array>${track(1, 0)}${track(2, 19_850)}</array>
      </dict></array>
    </dict>`);
    expect(tocOfPlist(xml)).toEqual({ first: 1, last: 2, leadout: 40_000, offsets: [150, 20_000] });
  });

  it("壊れていたら undefined", () => {
    expect(tocOfPlist("<plist><dict><key>a</key>")).toBeUndefined();
  });
});

describe("plist", () => {
  it("いろいろな値を読む", () => {
    expect(
      parsePlist(
        plistOf(`<dict>
          <key>s</key><string>a &amp; b</string>
          <key>n</key><integer>-3</integer>
          <key>t</key><true/>
          <key>l</key><array><real>1.5</real><false/></array>
          <key>e</key><array/>
        </dict>`),
      ),
    ).toEqual({ s: "a & b", n: -3, t: true, l: [1.5, false], e: [] });
  });
});

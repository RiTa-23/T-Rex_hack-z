import { describe, expect, it } from "vite-plus/test";
import { initialPick, nextPick, press, rowOf } from "#/my-songs/cd-pick";
import {
  audioFilesOf,
  estimateLengthMs,
  folderOfInput,
  isAudioFileName,
  trackNumberOf,
} from "#/my-songs/folder";

describe("どの きょくを いれる?", () => {
  it("はじめは全曲を選び、「いれる」にいる。決めればまるごと取り込む", () => {
    const state = initialPick(3);
    expect(state).toEqual({ cursor: 4, selected: [true, true, true] });
    expect(rowOf(state.cursor, 3)).toBe("import");
    expect(nextPick(state, "decide").import).toEqual([0, 1, 2]);
  });

  it("←→ で上下に動き、端では反対の端に回る", () => {
    const state = initialPick(3);
    expect(nextPick(state, "next").state.cursor).toBe(0);
    expect(nextPick({ ...state, cursor: 0 }, "prev").state.cursor).toBe(4);
    expect(nextPick({ ...state, cursor: 2 }, "prev").state.cursor).toBe(1);
  });

  it("曲の上で決めると、その曲だけ選ぶ・はずすが変わる", () => {
    const state = nextPick({ ...initialPick(3), cursor: 2 }, "decide").state;
    expect(state.selected).toEqual([true, false, true]);
    expect(press(state, 4).import).toEqual([0, 2]);
  });

  it("「ぜんぶ」は、全部選んでいればはずし、そうでなければ全部選ぶ", () => {
    const all = press(initialPick(3), 0).state;
    expect(all.selected).toEqual([false, false, false]);
    expect(press(all, 0).state.selected).toEqual([true, true, true]);
    expect(press({ cursor: 0, selected: [true, false, true] }, 0).state.selected).toEqual([
      true,
      true,
      true,
    ]);
  });

  it("1 曲も選んでいなければ、「いれる」を押しても取り込まない", () => {
    expect(press({ cursor: 0, selected: [false, false] }, 3).import).toBeUndefined();
  });

  it("もどるで閉じる", () => {
    expect(nextPick(initialPick(2), "cancel").close).toBe(true);
  });
});

describe("CD のフォルダから曲を集める", () => {
  const file = (name: string, size = 0, folder = "Audio CD") => {
    const result = new File([new Uint8Array(size)], name);
    Object.defineProperty(result, "webkitRelativePath", { value: `${folder}/${name}` });
    return result;
  };

  it("曲のファイルだけを、トラック番号の順に並べる", () => {
    const files = ["10 じゅう.aiff", "2 に.aiff", "1 いち.aiff", ".TOC.plist", "._1 いち.aiff"];
    expect(audioFilesOf(files.map((name) => file(name))).map(({ name }) => name)).toEqual([
      "1 いち.aiff",
      "2 に.aiff",
      "10 じゅう.aiff",
    ]);
  });

  it("CD の .aiff のほか、ふつうの音楽のファイルも曲とみなす", () => {
    expect(isAudioFileName("a.AIFF")).toBe(true);
    expect(isAudioFileName("a.mp3")).toBe(true);
    expect(isAudioFileName("a.jpg")).toBe(false);
    expect(isAudioFileName("mp3")).toBe(false);
  });

  it("フォルダの名前を CD の名前にする", () => {
    expect(folderOfInput([file("1 a.aiff", 0, "すきな アルバム")]).name).toBe("すきな アルバム");
  });

  it("いちばん上の .TOC.plist を TOC として拾う", () => {
    const top = file(".TOC.plist");
    const inner = new File([], ".TOC.plist");
    Object.defineProperty(inner, "webkitRelativePath", { value: "Audio CD/おまけ/.TOC.plist" });
    expect(folderOfInput([file("1 a.aiff"), inner, top]).toc).toBe(top);
    expect(folderOfInput([file("1 a.aiff"), inner]).toc).toBeUndefined();
  });

  it("名前の先頭からトラック番号を読む", () => {
    expect(trackNumberOf("03 きょく.aiff")).toBe(3);
    expect(trackNumberOf("10-きょく.aiff")).toBe(10);
    expect(trackNumberOf("きょく.aiff")).toBeUndefined();
  });

  it("AIFF なら、大きさからだいたいの長さを出す", () => {
    expect(estimateLengthMs(file("1 a.aiff", 44_100 * 4))).toBe(1000);
    expect(estimateLengthMs(file("a.mp3", 100))).toBeUndefined();
  });
});

import { Container, Graphics } from "pixi.js";
import { COLORS, OUTLINE_WIDTH, RESULT } from "#/config";
import { latestPhaseOf } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { drawCode } from "#/renderer/pixi/join-code";
import { createInkText } from "#/renderer/pixi/text";
import type { Song } from "#/score/chart";
import { encodeRecord, recordOf } from "#/sheet-print/record";

// 演奏した楽譜を印刷する画面 (/sheet) の QR。リザルトの左上に出す。
// 演奏の記録を URL に入れるので、リザルトが出たときに 1 度だけ作る。長すぎて QR に入りきらないときは出さない。
export function createSheetCode(state: ReadonlyPlayState, song: Song) {
  const { x, y, panel, size, label } = RESULT.sheetCode;
  const card = new Graphics()
    .roundRect(-panel.width / 2, 0, panel.width, panel.height, panel.radius)
    .fill({ color: COLORS.paper })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });
  const word = createInkText(label.fontSize);
  word.text = label.text;
  word.y = label.y;

  const view = new Container({ children: [card, word], visible: false });
  view.position.set(x, y);

  const build = () => {
    const record = recordOf(state, song, state.now, Date.now());
    if (!record) return;
    // 全部を大文字と数字と記号だけにすると、同じ長さでも QR のマスが少なく済む。
    const url = `${window.location.origin}/sheet/${encodeRecord(record)}`.toUpperCase();
    // 画面に出すだけなので、汚れには強くなくてよい。
    const code = drawCode(url, size, "L");
    code.position.set(-size / 2, panel.height - size - (panel.width - size) / 2);
    view.addChild(code);
    // 押しても開ける。別のタブで開くので、応援しているスマホはつながったままになる。
    view.eventMode = "static";
    view.cursor = "pointer";
    view.on("pointertap", () => window.open(url, "_blank"));
    view.visible = true;
  };

  let started = false;
  return {
    view,
    show: () => {
      if (started || !latestPhaseOf(state.phases, "result", state.now)) return;
      started = true;
      try {
        build();
      } catch {
        // QR に入りきらない。
      }
    },
  };
}

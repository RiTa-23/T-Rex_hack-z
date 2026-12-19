import { Container, Graphics } from "pixi.js";
import { encode } from "uqr";
import type { JoinCodeSwitch } from "#/cheer/qr-mode";
import { COLORS, JOIN_CODE, OUTLINE_WIDTH } from "#/config";
import { phaseAt } from "#/controller/phase";
import type { ReadonlyPlayState } from "#/play-store/play-store";
import { createInkText } from "#/renderer/pixi/text";

// 観客がスマホで応援に参加するための QR。途中からでも参加できるよう、演奏中も左の脇に出しておく。
// リザルトが出たら、ほかの演奏中の表示と一緒に消す。
// toggle.shown が false のあいだは出さない (?qr=0 やキーで消したとき)。毎フレーム読むので、その場で切り替わる。
export function createJoinCode(state: ReadonlyPlayState, url: string, toggle: JoinCodeSwitch) {
  const { x, y, panel, size, label } = JOIN_CODE;
  const card = new Graphics()
    .roundRect(-panel.width / 2, 0, panel.width, panel.height, panel.radius)
    .fill({ color: COLORS.paper })
    .stroke({ color: COLORS.ink, width: OUTLINE_WIDTH });

  const word = createInkText(label.fontSize);
  word.text = label.text;
  word.y = label.y;

  const code = drawCode(url, size);
  code.position.set(-size / 2, panel.height - size - (panel.width - size) / 2);

  const view = new Container({ children: [card, word, code] });
  view.position.set(x, y);
  view.onRender = () => {
    view.visible = toggle.shown && phaseAt(state.phases, state.now) !== "result";
  };
  return view;
}

// 読み取りには、まわりに 4 マスの余白が要る。QR の一部として空けておき、URL の長さでマスの数が変わっても保つ。
function drawCode(url: string, size: number) {
  const { data, size: cells } = encode(url, { ecc: "M", border: 4 });
  const cell = size / cells;
  const code = new Graphics();
  for (const [row, line] of data.entries()) {
    for (const [column, dark] of line.entries()) {
      if (dark) code.rect(column * cell, row * cell, cell, cell);
    }
  }
  return code.fill({ color: COLORS.ink });
}

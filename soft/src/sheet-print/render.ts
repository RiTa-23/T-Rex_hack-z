import { Application, Container } from "pixi.js";
import { BACKGROUND, SCREEN, SHEET, SHEET_PRINT } from "#/config";
import { createSceneView } from "#/renderer/pixi/background";
import { createSheetPage } from "#/renderer/pixi/sheet";
import { backdropOf, sceneAt } from "#/score/scenes";
import type { Replay } from "#/sheet-print/record";

// 演奏した楽譜を、紙 1 枚ぶんずつの絵にする。pixi.js はブラウザ専用なので、このモジュールは動的 import で読む。
// 1 枚は楽譜の 1 ページで、プレイ画面と同じ背景 (そのページを演奏しおえたときの場面) に、五線と叩いた印を重ねる。
// 返すのは絵の URL (blob:) の並び。使い終わったら release で手放す。
export async function renderSheetPages(played: Replay) {
  const { width, height, resolution } = SHEET_PRINT;
  const app = new Application();
  await app.init({
    width,
    height,
    resolution,
    background: BACKGROUND.paper,
    antialias: true,
    autoStart: false,
  });

  // 設計上の画面の幅を紙の幅に合わせ、五線が紙の上下の真ん中に来るように置く。
  const scale = width / SCREEN.width;
  const staffMiddle = SHEET.top + ((SHEET.rows - 1) * SHEET.rowGap + 4 * SHEET.lineGap) / 2;
  const y = height / 2 - staffMiddle * scale;
  const area = { x: 0, y: -y / scale, width: SCREEN.width, height: height / scale };

  const { song } = played;
  const backdrop = backdropOf(song);
  const bars = song.sections.reduce((sum, section) => sum + section.bars.taiko.length, 0);
  const barsPerPage = SHEET.barsPerRow * SHEET.rows;
  const urls: string[] = [];
  try {
    for (let page = 0; page < Math.max(1, Math.ceil(bars / barsPerPage)); page++) {
      const lastBar = Math.min((page + 1) * barsPerPage, bars) - 1;
      const scene = await createSceneView(
        backdrop.scenes[sceneAt(backdrop, lastBar)],
        app.renderer,
      );
      scene.fit(area);
      const view = new Container({
        children: [scene.view, createSheetPage(played, song, page)],
        scale,
        y,
      });
      app.renderer.render(view);
      // 描いた直後に取り出す。あとからだと、canvas の中身が消えていることがある。
      urls.push(URL.createObjectURL(await toBlob(app.canvas)));
      view.destroy({ children: true, texture: true, textureSource: true, context: true });
    }
  } finally {
    app.destroy(true, { children: true });
  }
  return { urls, release: () => urls.forEach((url) => URL.revokeObjectURL(url)) };
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("絵にできなかった")))),
  );
}

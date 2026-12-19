import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { qrModules, qrPath } from "#/cheer/qr";
import { joinUrl } from "#/cheer/room-name";
import { FONT_FAMILY, JOIN_PAGE } from "#/config";
import { loadFont } from "#/renderer/pixi/font";
import { INK, PAPER } from "#/song-select/ui";
import { isUltrasonicOn, readUltrasonic } from "#/ultrasonic/mode";

export const Route = createFileRoute("/join")({
  component: Join,
  // ?ultrasonic=0 / 1 で、QR から開いたスマホのモードを決める。書かなければ設定 (ULTRASONIC.enabled) どおり。
  validateSearch: readUltrasonic,
});

// 参加用の QR を出す画面。中身は部屋を指定しない /cheer なので、ゲーム画面を開き直して部屋が変わっても使える。
// 会場の画面に大きく出したり、印刷して壁やチラシに貼ったりする。
// 読み取ったスマホは「おとで さがす」で、近くで鳴っているゲーム画面の部屋に入る。
function Join() {
  const ultrasonic = isUltrasonicOn(Route.useSearch());
  // URL はこの画面を開いたサイトから作る。サーバーで描くときは場所がわからないので、開いてから作る。
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    setUrl(joinUrl(window.location.origin, ultrasonic));
  }, [ultrasonic]);
  useEffect(() => void loadFont(), []);

  return (
    <div
      className="join-page flex min-h-dvh flex-col items-center justify-center gap-[3vh] p-[4vh] text-center break-keep"
      style={{ backgroundColor: PAPER, color: INK, fontFamily: FONT_FAMILY }}
    >
      {/* 印刷では A4 の縦 1 枚に収め、背景の紙色は塗らずにインクを節約する。右下の開発ツールも出さない。 */}
      <style>{`
        @page { size: A4 portrait; margin: 15mm; }
        @media print {
          .join-page { min-height: auto !important; background: #fff !important; padding: 0 !important; gap: 8mm !important; }
          .join-qr { width: ${JOIN_PAGE.printSize} !important; }
          .join-page h1 { font-size: 30pt !important; }
          .join-page p { font-size: 16pt !important; }
          html, body { min-height: 0 !important; }
          body > :not(.join-page) { display: none !important; }
        }
      `}</style>
      <h1 className="text-[min(8vh,8vw)] leading-tight font-bold">{JOIN_PAGE.title}</h1>
      {url && <QrCode url={url} />}
      <p className="text-[min(4vh,5vw)] leading-relaxed font-bold">
        {ultrasonic ? JOIN_PAGE.guide : JOIN_PAGE.ultrasonicOff}
      </p>
      {url && <p className="font-mono text-[min(2.6vh,3.5vw)] break-all">{url}</p>}
    </div>
  );
}

/** QR を SVG で描く。印刷しても滲まないよう、マスの境目をぴったり合わせる (crispEdges)。 */
function QrCode({ url }: { url: string }) {
  const modules = qrModules(url);
  return (
    <svg
      className="join-qr aspect-square w-[min(60vh,80vw)] rounded-[2vh] border-[6px]"
      style={{ borderColor: INK, backgroundColor: "#fff" }}
      viewBox={`0 0 ${modules.size} ${modules.size}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={url}
    >
      <path d={qrPath(modules)} fill={INK} />
    </svg>
  );
}

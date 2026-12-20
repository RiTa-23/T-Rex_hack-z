import { useEffect, useRef, useState, type ReactNode } from "react";
import { Toggle } from "#/components/toggle";
import { FONT_FAMILY, PARTS, SONG_SELECT } from "#/config";
import { playSe } from "#/renderer/sound/se";
import { getQrDefault, setQrDefault } from "#/settings/qr-default";
import { useFullscreen } from "#/settings/use-fullscreen";
import { Character, partOf } from "#/song-select/ui";

// 設定のポップアップ。いまの画面の上に重ねて開く。
// マウスかキーボードで動かし、「とじる」の楽器か Escape で閉じる。
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const fullscreen = useFullscreen();
  const [qrDefault, setQrDefaultState] = useState(getQrDefault);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const cancel = partOf(SONG_SELECT.cancel);

  useEffect(() => {
    // 開いているあいだは、下の画面にキーを渡さない (楽器を叩いても曲が選ばれないようにする)。
    const onKeyDown = (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.repeat) return;
      const part = PARTS.find(({ key }) => key === event.code)?.id;
      if (part === SONG_SELECT.cancel || event.code === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-[4vw]"
      style={{ fontFamily: FONT_FAMILY }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="せってい"
        className="flex w-full max-w-[1100px] flex-col items-center gap-[3vh] rounded-[3vw] border-[6px] border-ink bg-paper px-[4vw] py-[4vh] text-ink"
      >
        <h2 className="text-[min(7vh,5vw)] font-bold">せってい</h2>

        <ul className="flex w-full flex-col text-[min(5vh,3.4vw)] font-bold">
          <Row label="ぜんがめん" note={fullscreenNote(fullscreen)}>
            <Toggle
              label="ぜんがめん"
              checked={fullscreen.isFullscreen}
              disabled={!fullscreen.available}
              onChange={() => {
                playSe("select");
                void fullscreen.toggle();
              }}
            />
          </Row>
          <Row label="QR を だす">
            <Toggle
              label="QR を だす"
              checked={qrDefault}
              onChange={(next) => {
                playSe("select");
                setQrDefaultState(next);
                setQrDefault(next);
              }}
            />
          </Row>
        </ul>

        <button
          type="button"
          onClick={onClose}
          className="flex cursor-pointer items-center gap-[1vw] rounded-full border-[5px] border-ink px-[2.4vw] py-[0.6vh] text-[min(4.5vh,2.6vw)] font-bold"
        >
          <Character part={cancel} />
          とじる
        </button>
      </div>
    </div>
  );
}

function fullscreenNote({ available, error }: { available: boolean; error: boolean }) {
  if (error) return "きりかえられませんでした";
  return available ? undefined : "この ブラウザでは つかえません";
}

/** 設定の 1 行。左に名前、右に動かすもの。 */
function Row({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-[3vw] border-ink/25 py-[3.5vh] not-first:border-t-[3px]">
      <span className="flex flex-col whitespace-nowrap">
        {label}
        {note && (
          <span role="alert" className="text-[0.5em] font-normal">
            {note}
          </span>
        )}
      </span>
      <span className="flex min-w-0 flex-1 items-center justify-end gap-[1.5vw]">{children}</span>
    </li>
  );
}

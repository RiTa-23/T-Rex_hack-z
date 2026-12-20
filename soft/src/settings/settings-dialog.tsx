import { useEffect, useRef, useState, type ReactNode } from "react";
import { Toggle } from "#/components/toggle";
import { FONT_FAMILY, PARTS, SONG_SELECT, VOLUME, type PartId, type VolumeChannel } from "#/config";
import { playSe } from "#/renderer/sound/se";
import { getQrDefault, setQrDefault } from "#/settings/qr-default";
import { useFullscreen } from "#/settings/use-fullscreen";
import { getVolume, setVolume } from "#/settings/volume";
import { Character, partOf } from "#/song-select/ui";

/** 効果音のつまみを離したときに鳴らす、大きさを確かめる音。 */
const SAMPLE: PartId = "handbell";

// 設定のポップアップ。いまの画面の上に重ねて、音の大きさ (曲・効果音・超音波)・全画面・QR を決める。
// マウスかキーボードで動かし、「とじる」の楽器か Escape で閉じる。楽器を叩くと音が鳴るので、大きさを確かめられる。
export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const fullscreen = useFullscreen();
  const [volumes, setVolumes] = useState(readVolumes);
  const [qrDefault, setQrDefaultState] = useState(getQrDefault);
  const soundRef = useRef<{ play: (part: PartId) => void } | undefined>(undefined);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const cancel = partOf(SONG_SELECT.cancel);

  useEffect(() => {
    let disposed = false;
    let sound: { play: (part: PartId) => void; destroy: () => void } | undefined;
    // Tone.js はブラウザ専用なので、SSR で読まれないようにここで読み込む。
    void import("#/renderer/sound/sound").then(({ createSound }) => {
      if (disposed) return;
      sound = createSound();
      soundRef.current = sound;
    });

    // 開いているあいだは、下の画面にキーを渡さない (楽器を叩いても曲が選ばれないようにする)。
    const onKeyDown = (event: KeyboardEvent) => {
      event.stopPropagation();
      if (event.repeat) return;
      const part = PARTS.find(({ key }) => key === event.code)?.id;
      if (part) sound?.play(part);
      if (part === SONG_SELECT.cancel || event.code === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      disposed = true;
      window.removeEventListener("keydown", onKeyDown, true);
      soundRef.current = undefined;
      sound?.destroy();
    };
  }, []);

  const playSample = (channel: VolumeChannel) => {
    if (channel === "se") soundRef.current?.play(SAMPLE);
  };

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
        className="flex w-full max-w-[1100px] flex-col items-center gap-[2vh] rounded-[3vw] border-[6px] border-ink bg-paper px-[4vw] py-[3vh] text-ink"
      >
        <h2 className="text-[min(5.5vh,4vw)] font-bold">せってい</h2>

        <ul className="flex w-full flex-col text-[min(4vh,3vw)] font-bold">
          {VOLUME.channels.map(({ id, label }) => (
            <Row key={id} label={label}>
              <input
                type="range"
                aria-label={`${label}の おおきさ`}
                className="volume-slider"
                min={0}
                max={1}
                step={VOLUME.step}
                value={volumes[id]}
                style={{ "--fill": `${volumes[id] * 100}%` } as React.CSSProperties}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setVolumes((before) => ({ ...before, [id]: next }));
                  setVolume(id, next);
                }}
                onPointerUp={() => playSample(id)}
                onKeyUp={(event) => {
                  if (/^(Arrow|Home|End|Page)/.test(event.key)) playSample(id);
                }}
              />
              <span className="w-[2.4em] text-right tabular-nums">
                {Math.round(volumes[id] * 100)}
              </span>
            </Row>
          ))}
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
          className="flex cursor-pointer items-center gap-[1vw] rounded-full border-[5px] border-ink px-[2.4vw] py-[0.6vh] text-[min(4vh,2.4vw)] font-bold"
        >
          <Character part={cancel} className="size-[8vh]" />
          とじる
        </button>
      </div>
    </div>
  );
}

// ポップアップはブラウザでしか開かないので、最初から保存してある大きさを読む。
function readVolumes(): Record<VolumeChannel, number> {
  return { bgm: getVolume("bgm"), se: getVolume("se"), ultrasonic: getVolume("ultrasonic") };
}

function fullscreenNote({ available, error }: { available: boolean; error: boolean }) {
  if (error) return "きりかえられませんでした";
  return available ? undefined : "この ブラウザでは つかえません";
}

/** 設定の 1 行。左に名前、右に動かすもの。 */
function Row({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <li className="flex items-center justify-between gap-[3vw] border-ink/25 py-[1.6vh] not-first:border-t-[3px]">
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

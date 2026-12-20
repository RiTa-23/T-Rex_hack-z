import { useSyncExternalStore, type CSSProperties } from "react";
import { VOLUME, type VolumeChannel } from "#/config";
import { getVolume, onVolumeChange, setVolume } from "#/settings/volume";

/** 音の大きさのつまみと、その数字。onCommit は、つまみを離したとき。 */
export function VolumeSlider({
  channel,
  label,
  onCommit,
}: {
  channel: VolumeChannel;
  /** 読み上げ用の名前。 */
  label: string;
  onCommit?: () => void;
}) {
  const volume = useSyncExternalStore(
    onVolumeChange,
    () => getVolume(channel),
    () => VOLUME.default,
  );
  return (
    <>
      <input
        type="range"
        aria-label={label}
        className="volume-slider"
        min={0}
        max={1}
        step={VOLUME.step}
        value={volume}
        style={{ "--fill": `${volume * 100}%` } as CSSProperties}
        onChange={(event) => setVolume(channel, Number(event.target.value))}
        onPointerUp={onCommit}
        onKeyUp={(event) => {
          if (/^(Arrow|Home|End|Page)/.test(event.key)) onCommit?.();
        }}
      />
      <span className="w-[2.4em] text-right tabular-nums">{Math.round(volume * 100)}</span>
    </>
  );
}

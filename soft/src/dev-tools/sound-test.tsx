import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import * as Tone from "tone";
import { createRoomName } from "#/cheer/room-name";
import { createClock } from "#/clock/clock";
import { SettingsButton } from "#/components/settings-button";
import { MUSIC, PARTS, ULTRASONIC, VOLUME, type VolumeChannel } from "#/config";
import type { Cue } from "#/controller/cue";
import { createLevelMeter, decibels, FLOOR_DB, toDb } from "#/dev-tools/level-meter";
import { playSe, type Se } from "#/renderer/sound/se";
import { createSound } from "#/renderer/sound/sound";
import { SONGS } from "#/score/songs";
import { getVolume, onVolumeChange, volumeGain } from "#/settings/volume";
import { VolumeSlider } from "#/settings/volume-slider";
import { createPreview } from "#/song-select/preview";
import { previewOfSong } from "#/song-select/use-song-preview";
import { createBeacon, type Beacon } from "#/ultrasonic/beacon";

// 開発用のサウンドテスト。曲・効果音・超音波を、遊ぶときと同じ部品で鳴らし、
// 設定のつまみを動かしたときに音の大きさが変わるかを、メーター (level-meter.ts) で確かめる。

/** いちばん大きかった値を覚えておくミリ秒。 */
const PEAK_HOLD_MS = 1500;

const CUES: readonly { id: Cue; label: string }[] = [
  { id: "count", label: "カウント" },
  { id: "start", label: "スタート" },
  { id: "finish", label: "おしまい" },
  { id: "result", label: "リザルト" },
];

/** 画面を操作したときの音。 */
const UI_SOUNDS: readonly { id: Se; label: string }[] = [
  { id: "select", label: "えらぶ" },
  { id: "decide", label: "きめる" },
  { id: "cancel", label: "もどる" },
];

const button = "cursor-pointer rounded-full border-[3px] border-ink px-4 py-1.5 font-bold";
const idle = `${button} bg-paper`;
const active = `${button} bg-accent text-paper`;

/** 鳴らす部品と、メーター。画面を開いているあいだだけ持つ。 */
function createPlayers() {
  // 部品がスピーカーにつなぐ前に、メーターを用意しておく。
  const meter = createLevelMeter();
  const preview = createPreview();
  const sound = createSound();
  let beacon: Beacon | undefined;
  return {
    meter,
    preview,
    sound,
    /** 超音波を流す・止める。流しているかを返す。 */
    toggleBeacon: () => {
      if (beacon) beacon.destroy();
      beacon = beacon
        ? undefined
        : createBeacon(createRoomName(), { clock: createClock(), busy: () => false });
      return beacon !== undefined;
    },
    destroy: () => {
      preview.destroy();
      sound.destroy();
      beacon?.destroy();
      meter.destroy();
    },
  };
}

export function SoundTest() {
  const players = useRef<ReturnType<typeof createPlayers> | undefined>(undefined);
  const [song, setSong] = useState<string | undefined>(undefined);
  const [beaconOn, setBeaconOn] = useState(false);

  useEffect(() => {
    const created = createPlayers();
    players.current = created;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const part = PARTS.find(({ key }) => key === event.code)?.id;
      if (part) created.sound.play(part);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      players.current = undefined;
      created.destroy();
    };
  }, []);

  const read = (channel: VolumeChannel) => players.current?.meter.read(channel) ?? FLOOR_DB;

  const playSong = (id: string | undefined) => {
    const target = SONGS.find((candidate) => candidate.id === id);
    players.current?.preview.play(target && previewOfSong(target));
    setSong(target?.id);
  };

  const playCue = async (cue: Cue) => {
    // 合図の音は、音を出せる状態になってからでないと鳴らない。
    await Tone.start();
    players.current?.sound.playCue(cue);
  };

  return (
    <main className="min-h-dvh bg-paper px-6 py-8 text-ink">
      <SettingsButton />
      <h1 className="text-3xl font-bold">サウンドテスト</h1>
      <p className="mt-2 max-w-[60em] text-sm leading-relaxed">
        曲・効果音・超音波を、遊ぶときと同じ部品で鳴らします。つまみ (右上の歯車の設定と同じもの)
        を動かして、メーターが変わるかを見てください。
        メーターはブラウザの中で測った値です。スピーカーから実際に出た音や、スマホに届くかまでは測れません。
      </p>

      <div className="mt-6 grid gap-5 lg:grid-cols-3">
        <Channel
          id="preview"
          read={read}
          note={`元の大きさは ${MUSIC.volume} × 曲ごとの倍率。曲を選ぶ画面の聞きどころ (20 秒の繰り返し) を流します。遊ぶときの曲は別のつまみ (あそぶときの きょく) で、流し始めたあとは変わりません。`}
        >
          {SONGS.map(({ id, title }) => (
            <button
              key={id}
              type="button"
              className={song === id ? active : idle}
              onClick={() => playSong(song === id ? undefined : id)}
            >
              {title}
            </button>
          ))}
        </Channel>

        <Channel
          id="se"
          read={read}
          note="上から、楽器・合図の音・画面を操作したときの音。楽器はキーボードの A S D F でも鳴ります。短い音なので、右の「最大」を見てください。"
        >
          {PARTS.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              className={idle}
              onClick={() => players.current?.sound.play(id)}
            >
              {name}
            </button>
          ))}
          {CUES.map(({ id, label }) => (
            <button key={id} type="button" className={idle} onClick={() => void playCue(id)}>
              {label}
            </button>
          ))}
          {UI_SOUNDS.map(({ id, label }) => (
            <button key={id} type="button" className={idle} onClick={() => playSe(id)}>
              {label}
            </button>
          ))}
        </Channel>

        <Channel
          id="ultrasonic"
          read={read}
          note={`元の大きさは ${ULTRASONIC.volume}。${ULTRASONIC.chirp.fromHz / 1000}〜${ULTRASONIC.chirp.toHz / 1000}kHz の音なので、耳ではほとんど聞こえません。`}
        >
          <button
            type="button"
            className={beaconOn ? active : idle}
            onClick={() => setBeaconOn(players.current?.toggleBeacon() ?? false)}
          >
            {beaconOn ? "流している (押すと止める)" : "超音波を流す"}
          </button>
        </Channel>
      </div>
    </main>
  );
}

/** 1 つの系統。つまみ、鳴らすボタン、メーターを並べる。 */
function Channel({
  id,
  read,
  note,
  children,
}: {
  id: VolumeChannel;
  read: (channel: VolumeChannel) => number;
  note: string;
  children: ReactNode;
}) {
  const { label } = VOLUME.channels.find((channel) => channel.id === id)!;
  const volume = useSyncExternalStore(
    onVolumeChange,
    () => getVolume(id),
    () => VOLUME.default,
  );
  const gain = volumeGain(id);
  return (
    <section className="flex flex-col gap-4 rounded-3xl border-[4px] border-ink bg-white p-5">
      <h2 className="text-2xl font-bold">
        {label} <span className="text-base font-normal">({id})</span>
      </h2>
      <div className="flex items-center gap-3 text-2xl font-bold">
        <VolumeSlider channel={id} label={`${label}の大きさ`} />
      </div>
      <p className="text-sm tabular-nums">
        つまみ {Math.round(volume * 100)} → 倍率 ×{gain.toFixed(3)} ({decibels(toDb(gain))})
      </p>
      <div className="flex flex-wrap gap-2">{children}</div>
      <Meter read={() => read(id)} />
      <p className="text-sm leading-relaxed">{note}</p>
    </section>
  );
}

// いまの大きさのバーと、少し前までの最大の印。
// 毎フレーム変わるので、React で描き直さず、自分の要素だけを書き換える。
function Meter({ read }: { read: () => number }) {
  const readRef = useRef(read);
  readRef.current = read;
  const bar = useRef<HTMLDivElement>(null);
  const mark = useRef<HTMLDivElement>(null);
  const nowText = useRef<HTMLSpanElement>(null);
  const peakText = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const ratio = (db: number) => `${((db - FLOOR_DB) / -FLOOR_DB) * 100}%`;
    let peak = { db: FLOOR_DB, at: 0 };
    let frame = requestAnimationFrame(function tick(at) {
      const now = readRef.current();
      if (now >= peak.db || at - peak.at > PEAK_HOLD_MS) peak = { db: now, at };
      if (bar.current) bar.current.style.width = ratio(now);
      if (mark.current) mark.current.style.left = ratio(peak.db);
      if (nowText.current) nowText.current.textContent = decibels(now);
      if (peakText.current) peakText.current.textContent = decibels(peak.db);
      frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <div>
      <div className="relative h-6 overflow-hidden rounded-full border-[3px] border-ink bg-shade">
        <div ref={bar} className="h-full w-0 bg-accent" />
        <div ref={mark} className="absolute top-0 left-0 h-full w-1 bg-ink" />
      </div>
      <p className="mt-1 flex justify-between text-sm tabular-nums">
        <span>
          いま <span ref={nowText}>無音</span>
        </span>
        <span>
          最大 <span ref={peakText}>無音</span>
        </span>
      </p>
    </div>
  );
}

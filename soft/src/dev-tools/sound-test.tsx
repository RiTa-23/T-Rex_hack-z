import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import * as Tone from "tone";
import { createRoomName } from "#/cheer/room-name";
import { createClock } from "#/clock/clock";
import { SettingsButton } from "#/components/settings-button";
import { MUSIC, PARTS, ULTRASONIC, VOLUME, type PartId, type VolumeChannel } from "#/config";
import type { Cue } from "#/controller/cue";
import { createSound } from "#/renderer/sound/sound";
import { SONGS } from "#/score/songs";
import { setSpeakerTap } from "#/settings/speaker";
import { getVolume, onVolumeChange, volumeGain } from "#/settings/volume";
import { VolumeSlider } from "#/settings/volume-slider";
import { createPreview, type Preview } from "#/song-select/preview";
import { previewOfSong } from "#/song-select/use-song-preview";
import { createBeacon, type Beacon } from "#/ultrasonic/beacon";

// 開発用のサウンドテスト。曲・効果音・超音波を、遊ぶときと同じ部品で鳴らし、
// 設定のつまみを動かしたときにスピーカーへ出る音の大きさが変わるかを、メーターで確かめる。
// メーターはブラウザの中で測る。スピーカーから実際に出た音や、スマホに届くかまでは測れない。

/** メーターの下の端 (dBFS)。これより小さい音は、鳴っていないとみなす。 */
const FLOOR_DB = -72;
/** いちばん大きかった値を覚えておくミリ秒。 */
const PEAK_HOLD_MS = 1500;
const FFT_SIZE = 2048;

const CUES: readonly { id: Cue; label: string }[] = [
  { id: "count", label: "カウント" },
  { id: "start", label: "スタート" },
  { id: "finish", label: "おしまい" },
  { id: "result", label: "リザルト" },
];

/** 音の波形を読む口。 */
type Probe = { read: () => Float32Array; alive: () => boolean };
type Level = { now: number; peak: number };
type Levels = Record<VolumeChannel, Level>;

const SILENT: Levels = {
  bgm: { now: FLOOR_DB, peak: FLOOR_DB },
  se: { now: FLOOR_DB, peak: FLOOR_DB },
  ultrasonic: { now: FLOOR_DB, peak: FLOOR_DB },
};

const button =
  "cursor-pointer rounded-full border-[3px] border-ink bg-paper px-4 py-1.5 font-bold disabled:cursor-not-allowed disabled:opacity-40";
const pressed =
  "cursor-pointer rounded-full border-[3px] border-ink bg-accent px-4 py-1.5 font-bold text-paper";

export function SoundTest() {
  const levels = useLevels();
  const [song, setSong] = useState<string | undefined>(undefined);
  const [beaconOn, setBeaconOn] = useState(false);
  const preview = useRef<Preview | undefined>(undefined);
  const sound = useRef<ReturnType<typeof createSound> | undefined>(undefined);
  const beacon = useRef<Beacon | undefined>(undefined);

  useEffect(() => {
    preview.current = createPreview();
    sound.current = createSound();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const part = PARTS.find(({ key }) => key === event.code)?.id;
      if (part) sound.current?.play(part);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      preview.current?.destroy();
      sound.current?.destroy();
      beacon.current?.destroy();
    };
  }, []);

  const playSong = (id: string | undefined) => {
    const target = SONGS.find((candidate) => candidate.id === id);
    preview.current?.play(target && previewOfSong(target));
    setSong(target?.id);
  };

  const playCue = async (cue: Cue) => {
    // 合図の音は、音を出せる状態になってからでないと鳴らない。
    await Tone.start();
    sound.current?.playCue(cue);
  };

  const toggleBeacon = () => {
    if (beacon.current) {
      beacon.current.destroy();
      beacon.current = undefined;
    } else {
      beacon.current = createBeacon(createRoomName(), { clock: createClock(), busy: () => false });
    }
    setBeaconOn(beacon.current !== undefined);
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
          id="bgm"
          level={levels.bgm}
          note={`元の大きさは ${MUSIC.volume} × 曲ごとの倍率。曲を選ぶ画面の聞きどころ (20 秒の繰り返し) を流します。遊ぶときの曲も同じつまみが効きますが、流し始めたあとは変わりません。`}
        >
          {SONGS.map(({ id, title }) => (
            <button
              key={id}
              type="button"
              className={song === id ? pressed : button}
              onClick={() => playSong(song === id ? undefined : id)}
            >
              {title}
            </button>
          ))}
        </Channel>

        <Channel
          id="se"
          level={levels.se}
          note="楽器はキーボードの A S D F でも鳴ります。短い音なので、右の「最大」を見てください。"
        >
          {PARTS.map(({ id, name }) => (
            <button
              key={id}
              type="button"
              className={button}
              onClick={() => sound.current?.play(id as PartId)}
            >
              {name}
            </button>
          ))}
          {CUES.map(({ id, label }) => (
            <button key={id} type="button" className={button} onClick={() => void playCue(id)}>
              {label}
            </button>
          ))}
        </Channel>

        <Channel
          id="ultrasonic"
          level={levels.ultrasonic}
          note={`元の大きさは ${ULTRASONIC.volume}。${ULTRASONIC.chirp.fromHz / 1000}〜${ULTRASONIC.chirp.toHz / 1000}kHz の音なので、耳ではほとんど聞こえません。`}
        >
          <button type="button" className={beaconOn ? pressed : button} onClick={toggleBeacon}>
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
  level,
  note,
  children,
}: {
  id: VolumeChannel;
  level: Level;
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
      <Meter level={level} />
      <p className="text-sm leading-relaxed">{note}</p>
    </section>
  );
}

/** いまの大きさのバーと、少し前までの最大の印。 */
function Meter({ level }: { level: Level }) {
  const ratio = (db: number) => `${((Math.max(db, FLOOR_DB) - FLOOR_DB) / -FLOOR_DB) * 100}%`;
  return (
    <div>
      <div className="relative h-6 overflow-hidden rounded-full border-[3px] border-ink bg-shade">
        <div className="h-full bg-accent" style={{ width: ratio(level.now) }} />
        <div className="absolute top-0 h-full w-1 bg-ink" style={{ left: ratio(level.peak) }} />
      </div>
      <p className="mt-1 flex justify-between text-sm tabular-nums">
        <span>いま {decibels(level.now)}</span>
        <span>最大 {decibels(level.peak)}</span>
      </p>
    </div>
  );
}

/** スピーカーに出る音の大きさ (実効値の dBFS) を、系統ごとに測り続ける。 */
function useLevels(): Levels {
  const [levels, setLevels] = useState<Levels>(SILENT);

  useEffect(() => {
    const probes: Record<VolumeChannel, Probe[]> = { bgm: [], se: [], ultrasonic: [] };

    // 曲と超音波は、スピーカーにつなぐところ (toSpeaker) に測る口を足す。
    const analysers = new WeakMap<BaseAudioContext, AnalyserNode>();
    setSpeakerTap((channel, node) => {
      let analyser = analysers.get(node.context);
      if (!analyser) {
        analyser = new AnalyserNode(node.context, { fftSize: FFT_SIZE });
        analysers.set(node.context, analyser);
        const wave = new Float32Array(FFT_SIZE);
        const made = analyser;
        probes[channel].push({
          read: () => {
            made.getFloatTimeDomainData(wave);
            return wave;
          },
          alive: () => node.context.state !== "closed",
        });
      }
      node.connect(analyser);
    });
    // 効果音は Tone.js の出口をそのまま測る。Tone.js を使うのは効果音だけ。
    const seAnalyser = new Tone.Analyser("waveform", FFT_SIZE);
    Tone.getDestination().connect(seAnalyser);
    probes.se.push({ read: () => seAnalyser.getValue() as Float32Array, alive: () => true });

    const peaks: Record<VolumeChannel, { db: number; at: number }> = {
      bgm: { db: FLOOR_DB, at: 0 },
      se: { db: FLOOR_DB, at: 0 },
      ultrasonic: { db: FLOOR_DB, at: 0 },
    };
    const measure = (channel: VolumeChannel, at: number): Level => {
      probes[channel] = probes[channel].filter((probe) => probe.alive());
      const now = Math.max(FLOOR_DB, ...probes[channel].map((probe) => toDb(rms(probe.read()))));
      const peak = peaks[channel];
      if (now >= peak.db || at - peak.at > PEAK_HOLD_MS) peaks[channel] = { db: now, at };
      return { now, peak: peaks[channel].db };
    };

    let frame = requestAnimationFrame(function tick(at) {
      setLevels({
        bgm: measure("bgm", at),
        se: measure("se", at),
        ultrasonic: measure("ultrasonic", at),
      });
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      setSpeakerTap(undefined);
      seAnalyser.dispose();
    };
  }, []);

  return levels;
}

function rms(wave: Float32Array): number {
  let sum = 0;
  for (const value of wave) sum += value * value;
  return Math.sqrt(sum / wave.length);
}

function toDb(amplitude: number): number {
  return amplitude > 0 ? Math.max(FLOOR_DB, 20 * Math.log10(amplitude)) : FLOOR_DB;
}

function decibels(db: number): string {
  return db <= FLOOR_DB ? "無音" : `${db.toFixed(1)} dB`;
}

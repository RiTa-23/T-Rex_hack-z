import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { readQr } from "#/cheer/qr-mode";
import { readRoom } from "#/cheer/room-name";
import { SettingsButton } from "#/components/settings-button";
import { HazeBackground } from "#/components/haze-background";
import { Logo } from "#/components/logo";
import { SwapFrames } from "#/components/swap-frames";
import { FONT_FAMILY, PARTS, TITLE } from "#/config";
import { playSe } from "#/renderer/sound/se";
import { useSelectKeys } from "#/song-select/use-select-keys";
import { readUltrasonic } from "#/ultrasonic/mode";

export const Route = createFileRoute("/")({
  component: Title,
  // ?room= と ?ultrasonic= と ?qr= は、そのまま /songs に引き継ぐ。
  validateSearch: (search) => ({
    ...readRoom(search),
    ...readUltrasonic(search),
    ...readQr(search),
  }),
});

// タイトル画面。楽器のどれかを叩く (キーボードの Enter やクリックでもよい) と、曲を選ぶ画面に進む。
function Title() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [started, setStarted] = useState(false);

  const start = () => {
    if (!started) playSe("decide");
    setStarted(true);
  };
  useSelectKeys(start);
  useEffect(() => {
    if (!started) return;
    const timer = setTimeout(() => void navigate({ to: "/songs", search }), TITLE.startMs);
    return () => clearTimeout(timer);
  }, [started, navigate, search]);

  return (
    <>
      <HazeBackground />
      <SettingsButton />
      <button
        type="button"
        onClick={start}
        className="flex min-h-dvh w-full cursor-pointer flex-col items-center justify-center gap-[5vh] overflow-hidden px-[4vw] py-[4vh] select-none text-ink"
        style={{ fontFamily: FONT_FAMILY }}
      >
        <h1>
          <Logo className="h-[min(48vh,38vw)]" />
        </h1>
        <span className="flex items-end gap-[3vw]">
          {PARTS.map((part, at) => (
            <SwapFrames
              key={part.id}
              frames={started ? part.hitFrames : part.frames}
              alt={part.name}
              className="title-bob h-[min(18vh,13vw)] w-[min(18vh,13vw)]"
              style={{ animationDelay: `${at * -350}ms` }}
            />
          ))}
        </span>
        <span className="title-prompt text-[min(6vh,4.6vw)] font-bold">{TITLE.prompt}</span>
      </button>
    </>
  );
}

import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import { SCREEN } from "#/config";
import { placeOnScreen } from "#/renderer/pixi/screen-place";

// HTML で組む画面を、プレイ画面と同じ「設計上の画面」(SCREEN) に収める枠。
// 中身は SCREEN の px で組み、枠の大きさに合わせて丸ごと拡大縮小する。置き方は placeOnScreen と同じ。
// 外側の枠は実際の画面いっぱいに広がる。背景の色は外側に付けて、設計上の画面の外まで塗る。

type Place = ReturnType<typeof placeOnScreen>;

export function ScreenStage({
  className = "",
  children,
  ...frame
}: Omit<ComponentProps<"div">, "children"> & { children: ReactNode }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place | undefined>(undefined);

  useLayoutEffect(() => {
    const element = frameRef.current;
    if (!element) return;
    const fit = () =>
      setPlace(placeOnScreen({ width: element.clientWidth, height: element.clientHeight }));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={frameRef} className={`relative h-dvh w-full overflow-hidden ${className}`} {...frame}>
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          width: SCREEN.width,
          height: SCREEN.height,
          // 枠の大きさが分かるまでは出さない (拡大縮小する前の大きさで一瞬見えるのを防ぐ)。
          visibility: place ? undefined : "hidden",
          transform: place
            ? `translate(${place.x}px, ${place.y}px) scale(${place.scale})`
            : undefined,
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** 設計上の画面の外に見えている余白まで覆うための、はみ出しの幅。縦長の画面で上に空く高さより大きくしておく。 */
const COVER_BLEED = SCREEN.height * 4;

// 画面全体を覆う幕 (「これで あそぶ?」など)。ScreenStage の中に置く。
// 設計上の画面の外まで覆い、中身は設計上の画面の中央に置く。
export function ScreenCover({ className = "", style, ...rest }: ComponentProps<"div">) {
  return (
    <div
      className={`absolute flex items-center justify-center ${className}`}
      style={{ inset: -COVER_BLEED, ...style }}
      {...rest}
    />
  );
}

import { useEffect, useRef } from "react";
import { HAZE } from "#/config";
import { createHaze } from "#/renderer/haze";

// 画面いっぱいに敷く、もやの背景。WebGL を使えないときは、紙色のままにする。
export function HazeBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const paint = canvas && createHaze(canvas);
    if (!canvas || !paint) return;

    const draw = (now: number) => {
      const ratio = Math.min(window.devicePixelRatio, HAZE.maxResolution);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      paint(now);
    };

    // 動きを減らす設定では、流さずに 1 枚だけ描く。
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      draw(0);
      const observer = new ResizeObserver(() => draw(0));
      observer.observe(canvas);
      return () => observer.disconnect();
    }
    let frame = requestAnimationFrame(function update(now) {
      frame = requestAnimationFrame(update);
      draw(now);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none fixed inset-0 -z-10 h-full w-full bg-paper"
    />
  );
}

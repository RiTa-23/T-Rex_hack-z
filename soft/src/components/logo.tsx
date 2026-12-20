import logo1 from "#/assets/logo/logo-1.png";
import logo2 from "#/assets/logo/logo-2.png";
import { SwapFrames } from "#/components/swap-frames";
import { LOGO } from "#/config";

// 手書きの 2 枚を交互に出して、ゆらゆら動いて見えるロゴ。
export function Logo({ className = "" }: { className?: string }) {
  return (
    <SwapFrames
      frames={[logo1, logo2]}
      alt={LOGO.name}
      className={className}
      style={{ aspectRatio: `${LOGO.width} / ${LOGO.height}` }}
    />
  );
}

import logo1 from "#/assets/logo/logo-1.png";
import logo2 from "#/assets/logo/logo-2.png";
import { LOGO } from "#/config";

// 手書きの 2 枚を交互に出して、ゆらゆら動いて見えるロゴ。
// 2 枚めは 1 枚めの上に重ね、半周期ずらして出したり消したりする。
export function Logo({ className = "" }: { className?: string }) {
  const period = `${LOGO.swapMs * 2}ms`;
  return (
    <span
      className={`relative block ${className}`}
      style={{ aspectRatio: `${LOGO.width} / ${LOGO.height}` }}
    >
      <img
        src={logo1}
        alt={LOGO.name}
        draggable={false}
        className="logo-frame absolute inset-0 h-full w-full"
        style={{ animationDuration: period, animationDelay: `-${LOGO.swapMs}ms` }}
      />
      <img
        src={logo2}
        alt=""
        draggable={false}
        className="logo-frame absolute inset-0 h-full w-full"
        style={{ animationDuration: period }}
      />
    </span>
  );
}

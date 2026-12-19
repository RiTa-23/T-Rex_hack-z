import { LOGO } from "#/config";

// 線が少しだけ違う 2 枚を交互に出して、手書きの絵のようにゆらゆら動かす。
// 2 枚めは 1 枚めの上に重ね、半周期ずらして出したり消したりする。大きさは className か style で決める。
export function SwapFrames({
  frames,
  alt,
  className = "",
  style,
}: {
  frames: readonly [string, string];
  alt: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const period = `${LOGO.swapMs * 2}ms`;
  return (
    <span className={`relative block ${className}`} style={style}>
      <img
        src={frames[0]}
        alt={alt}
        draggable={false}
        className="swap-frame absolute inset-0 h-full w-full"
        style={{ animationDuration: period, animationDelay: `-${LOGO.swapMs}ms` }}
      />
      <img
        src={frames[1]}
        alt=""
        draggable={false}
        className="swap-frame absolute inset-0 h-full w-full"
        style={{ animationDuration: period }}
      />
    </span>
  );
}

import { CHEER } from "#/config";

// スマホを震わせる手ごたえ。ブラウザ専用。震わせられない端末では何も起きない。
//
// Android などは Vibration API (navigator.vibrate) で、長さも配列のとおりに震わせられる。
// iPhone の Safari は Vibration API に対応していない。代わりに、スイッチ (<input type="checkbox" switch>) を
// 切り替えたときに iOS が出す、軽い「コツッ」という手ごたえを使う。1 回の切り替えで 1 回だけ震える。
// ただし iOS 26.5 からは、指で直接スイッチを切り替えたときしか震えない。スクリプトからの切り替えで
// 震えるのは iOS 26.4 まで。iPhone で確実に震わせられるのは、指が触れる場所にスイッチを敷いておき (coverWithSwitch)、
// タップがそのままスイッチに届くときだけになる。
// 参考: https://azukiazusa.dev/blog/ios-safari-web-haptics

/** Vibration API で震わせられるか。 */
export function canVibrate(): boolean {
  return typeof navigator !== "undefined" && typeof navigator.vibrate === "function";
}

/** pattern は震える長さ (ミリ秒)。配列なら「震える・止まる・震える…」の長さ。 */
export function vibrate(pattern: number | readonly number[]): void {
  if (canVibrate()) {
    navigator.vibrate([pattern].flat());
    return;
  }
  // 震える長さは選べないので、震える回数だけ合わせる。間があいていないと 1 回にまとまるので、少なくとも hapticGapMs あける。
  const steps = [pattern].flat();
  let at = 0;
  for (let index = 0; index < steps.length; index += 2) {
    setTimeout(toggleSwitch, at);
    at += Math.max(CHEER.feedback.hapticGapMs, steps[index] + (steps[index + 1] ?? 0));
  }
}

let hidden: HTMLLabelElement | undefined;

// 見えないスイッチを、スクリプトから切り替える。iOS 26.4 までの iPhone はこれで震える。
function toggleSwitch() {
  if (typeof document === "undefined") return;
  if (!hidden) {
    hidden = document.createElement("label");
    hidden.ariaHidden = "true";
    hidden.style.display = "none";
    hidden.append(createSwitch());
    document.body.append(hidden);
  }
  hidden.click();
}

// host 全体に、見えないスイッチを重ねる。タップするとスイッチが切り替わり、iPhone が震える。
// タップは host にも届くので、host の pointerdown などはそのまま使える。戻り値を呼ぶと取り除く。
// Vibration API で震わせられる端末では、何も重ねない。
export function coverWithSwitch(host: HTMLElement): () => void {
  if (canVibrate()) return () => {};
  const label = document.createElement("label");
  label.ariaHidden = "true";
  Object.assign(label.style, { position: "absolute", inset: "0", touchAction: "none" });
  label.style.setProperty("-webkit-tap-highlight-color", "transparent");
  // スイッチ自体は指の下に置かず、label に届いたタップを切り替えに回してもらう。
  const input = createSwitch();
  Object.assign(input.style, {
    position: "absolute",
    width: "1px",
    height: "1px",
    visibility: "hidden",
  });
  label.append(input);
  host.append(label);
  return () => label.remove();
}

/** スイッチの input。iOS が手ごたえを出すのは、switch 属性の付いた checkbox だけ。 */
function createSwitch(): HTMLInputElement {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.setAttribute("switch", "");
  input.tabIndex = -1;
  return input;
}

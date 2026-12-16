// スマホの動きのセンサー。使えるのは HTTPS か localhost で開いたときだけ。

type Permission = { requestPermission?: () => Promise<PermissionState> };

// センサーを使う許可をもらう。使えるなら true。
// iPhone は、ボタンを押した処理の中で直接呼ばないと許可を求められない。前に await を挟まないこと。
// 許可の仕組みがないブラウザでは、そのまま使える。
export async function requestMotion(): Promise<boolean> {
  if (typeof DeviceMotionEvent === "undefined") return false;
  const motion = DeviceMotionEvent as Permission;
  if (!motion.requestPermission) return true;
  try {
    return (await motion.requestPermission()) === "granted";
  } catch {
    return false;
  }
}

// 回転の速さ (度/秒) を知らせ続ける。戻り値を呼ぶと止まる。
// ジャイロのない端末では、センサーのイベントが来ても値が入っていないので、何も知らせない。
export function watchRotation(
  listener: (speed: number, time: number) => void,
  target: EventTarget = window,
): () => void {
  const onMotion = (event: Event) => {
    const { rotationRate, timeStamp } = event as DeviceMotionEvent;
    const axes = [rotationRate?.alpha, rotationRate?.beta, rotationRate?.gamma];
    if (axes.every((axis) => axis == null)) return;
    // 持ち方や振る向きによらないよう、3 つの軸をまとめた速さにする。
    listener(Math.hypot(...axes.map((axis) => axis ?? 0)), timeStamp);
  };
  target.addEventListener("devicemotion", onMotion);
  return () => target.removeEventListener("devicemotion", onMotion);
}

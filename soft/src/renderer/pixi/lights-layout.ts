type Frame = { width: number; height: number; maxPitch: number };

// count 個の丸を、枠に収まるいちばん大きな間隔で格子に並べる。間隔は maxPitch まで。
// 列は、枠に入るだけの数と丸の数の少ないほうにする。少人数でも中央に寄せられるように。
export function layoutLights(count: number, { width, height, maxPitch }: Frame) {
  let pitch = maxPitch;
  while (Math.floor(width / pitch) * Math.floor(height / pitch) < count) pitch *= 0.97;
  return { pitch, columns: Math.max(1, Math.min(count, Math.floor(width / pitch))) };
}

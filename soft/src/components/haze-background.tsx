import { useEffect, useRef } from "react";
import { HAZE } from "#/config";

const VERTEX = `attribute vec2 position; void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

// ノイズを重ねた値 (fbm) で座標をずらし、もう一度ノイズを引く。ずらす量を時間で動かすと、もやが流れて見える。
const FRAGMENT = `
precision highp float;
uniform vec2 uSize;
uniform float uTime, uScale, uWarp, uGrain;
uniform vec3 uColor0, uColor1, uColor2, uColor3;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}
float fbm(vec2 p) {
  float value = 0.0, amount = 0.5;
  for (int i = 0; i < 5; i++) {
    value += amount * noise(p);
    p = p * 2.02 + vec2(11.3, 7.7);
    amount *= 0.5;
  }
  return value;
}
void main() {
  vec2 p = gl_FragCoord.xy / uSize.y * uScale;
  float t = uTime;
  vec2 q = vec2(fbm(p + vec2(0.0, t)), fbm(p + vec2(5.2, 1.3) - t * 0.8));
  vec2 r = vec2(
    fbm(p + uWarp * q + vec2(1.7, 9.2) + t * 0.6),
    fbm(p + uWarp * q + vec2(8.3, 2.8) - t * 0.5)
  );
  float f = fbm(p + uWarp * r);
  vec3 color = uColor0;
  color = mix(color, uColor1, smoothstep(0.30, 0.72, f) * 0.85);
  color = mix(color, uColor2, smoothstep(0.35, 0.75, r.x) * 0.75);
  color = mix(color, uColor3, smoothstep(0.40, 0.80, q.y) * 0.55);
  float grain = hash(gl_FragCoord.xy) - 0.5 + (noise(gl_FragCoord.xy * 0.35) - 0.5) * 0.6;
  gl_FragColor = vec4(color + grain * uGrain, 1.0);
}`;

// 画面いっぱいに敷く、もやの背景。WebGL を使えないときは、紙色のままにする。
export function HazeBackground() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const gl = canvas?.getContext("webgl", { antialias: false });
    if (!canvas || !gl) return;

    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) return;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, "position");
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    // 画面全体を覆う三角形 1 枚。
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const uniform = (name: string) => gl.getUniformLocation(program, name);
    HAZE.colors.forEach((color, at) => {
      gl.uniform3f(
        uniform(`uColor${at}`),
        ((color >> 16) & 0xff) / 255,
        ((color >> 8) & 0xff) / 255,
        (color & 0xff) / 255,
      );
    });
    gl.uniform1f(uniform("uScale"), HAZE.scale);
    gl.uniform1f(uniform("uWarp"), HAZE.warp);
    gl.uniform1f(uniform("uGrain"), HAZE.grain);
    const size = uniform("uSize");
    const time = uniform("uTime");

    const draw = (now: number) => {
      const ratio = Math.min(window.devicePixelRatio, HAZE.maxResolution);
      const width = Math.round(canvas.clientWidth * ratio);
      const height = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      gl.uniform2f(size, width, height);
      gl.uniform1f(time, (now / 1000) * HAZE.speed);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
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

import type { Container } from "pixi.js";

/** 画面に重ねる層。画面の大きさへの合わせ方は、それぞれの層が自分で決める。 */
export type Layer = {
  view: Container;
  resize: (width: number, height: number) => void;
};

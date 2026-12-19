import { Graphics, GraphicsContext, type Container } from "pixi.js";
import { SHEET, type Part } from "#/config";
import { createPool, type IPoolItem } from "./pool";

// 楽譜に置く、パート 1 つぶんの花と点。うまく叩けたら花、叩けなかったら点。
// 形はパートの色で 1 度だけ作り、使い回す。どこに置くかは、呼ぶ側 (sheet.ts) が決める。
// takeFlowers と takeDots は、いま出す数を渡すと、そのぶんを parent の上に出して返す。
export function createSheetMarks(parent: Container, part: Part) {
  const shapes = {
    flower: createFlowerShape(part.color),
    dot: createDotShape(part.color),
  };
  const poolOf = (shape: GraphicsContext) =>
    createPool((): IPoolItem => ({ view: parent.addChild(new Graphics(shape)) }));
  return {
    part,
    takeFlowers: poolOf(shapes.flower),
    takeDots: poolOf(shapes.dot),
    destroy: () => Object.values(shapes).forEach((shape) => shape.destroy()),
  };
}

// 花びら 5 枚の花。ふちをつける。
function createFlowerShape(color: number) {
  const { radius, center } = SHEET.flower;
  const petals = Array.from({ length: 5 }, (_, index) => {
    const angle = (index / 5) * Math.PI * 2 - Math.PI / 2;
    return { x: Math.cos(angle) * radius * 0.56, y: Math.sin(angle) * radius * 0.56 };
  });
  const shape = new GraphicsContext();
  for (const { x, y } of petals) shape.circle(x, y, radius * 0.46 + SHEET.rim.width);
  shape.fill({ color: SHEET.rim.color });
  for (const { x, y } of petals) shape.circle(x, y, radius * 0.46);
  shape.fill({ color });
  return shape.circle(0, 0, radius * 0.36).fill({ color: center });
}

// ふちのついた小さな点。
function createDotShape(color: number) {
  return new GraphicsContext()
    .circle(0, 0, SHEET.dot.radius)
    .fill({ color })
    .stroke({ color: SHEET.rim.color, width: SHEET.rim.width });
}

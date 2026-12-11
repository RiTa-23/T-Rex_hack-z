import { createFileRoute } from "@tanstack/react-router";
import { Stage } from "#/components/play/Stage";

// 中身はすべてブラウザ側の PixiJS が描くので、サーバーでは描画しない。
export const Route = createFileRoute("/play")({ component: Stage, ssr: false });

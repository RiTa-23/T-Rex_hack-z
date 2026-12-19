import handler from "@tanstack/react-start/server-entry";
import { routePartykitRequest } from "partyserver";
import { routeDiscRequest } from "#/my-songs/disc-server";

// Workers の入口。応援の通信 (/parties/...) は Durable Object に渡し、
// CD のジャケット探しの中継 (/api/disc/...) は disc-server.ts で答え、それ以外は画面を返す。

// wrangler.jsonc の durable_objects が、ここから export されたクラスを名前で探す。
export { CheerRoom } from "#/cheer/room";

export default {
  async fetch(request: Request, env: Parameters<typeof routePartykitRequest>[1]) {
    return (
      (await routePartykitRequest(request, env)) ??
      (await routeDiscRequest(request, env)) ??
      handler.fetch(request)
    );
  },
};

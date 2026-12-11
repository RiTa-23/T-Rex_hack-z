import { useEffect, useState } from "react";
import { useApplication } from "@pixi/react";

/** canvas の大きさ (CSS ピクセル)。変わると再描画される。<Application> の内側でだけ使える。 */
export function useScreenSize() {
  const { app } = useApplication();
  const [size, setSize] = useState({ width: app.screen.width, height: app.screen.height });

  useEffect(() => {
    const update = () => setSize({ width: app.screen.width, height: app.screen.height });
    update();
    app.renderer.on("resize", update);
    // アプリの破棄が先に済んでいると renderer はもうない。
    return () => void app.renderer?.off("resize", update);
  }, [app]);

  return size;
}

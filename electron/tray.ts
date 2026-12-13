import path from "node:path";
import { Tray, nativeImage, nativeTheme } from "electron";
import { createTrayMenu, type TrayMenuActions } from "./tray-menu.js";

function darkTaskbar(): boolean {
  const theme = nativeTheme as typeof nativeTheme & {
    shouldUseDarkColorsForSystemIntegration?: boolean;
  };
  return (
    theme.shouldUseDarkColorsForSystemIntegration ?? theme.shouldUseDarkColors
  );
}

export type AppTray = { refresh: () => void; destroy: () => void };

function trayIcon(iconDir: string) {
  return nativeImage.createFromPath(
    path.join(iconDir, darkTaskbar() ? "tray-dark.png" : "tray-light.png"),
  );
}

export function createAppTray(
  iconDir: string,
  rendererDist: string,
  actions: TrayMenuActions,
): AppTray {
  const tray = new Tray(trayIcon(iconDir));
  tray.setToolTip("Liner");
  const menu = createTrayMenu(rendererDist, actions);
  tray.on("click", actions.show);
  tray.on("right-click", () => menu.open());
  const followTheme = () => {
    if (!tray.isDestroyed()) tray.setImage(trayIcon(iconDir));
  };
  nativeTheme.on("updated", followTheme);
  return {
    refresh: () => menu.refresh(),
    destroy() {
      nativeTheme.removeListener("updated", followTheme);
      menu.destroy();
      tray.destroy();
    },
  };
}

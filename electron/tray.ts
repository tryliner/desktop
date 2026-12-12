import path from "node:path";
import { Menu, Tray, nativeImage, nativeTheme } from "electron";

function darkTaskbar(): boolean {
  const theme = nativeTheme as typeof nativeTheme & {
    shouldUseDarkColorsForSystemIntegration?: boolean;
  };
  return (
    theme.shouldUseDarkColorsForSystemIntegration ?? theme.shouldUseDarkColors
  );
}

export type AppTray = { destroy: () => void };

function trayIcon(iconDir: string) {
  return nativeImage.createFromPath(
    path.join(iconDir, darkTaskbar() ? "tray-dark.png" : "tray-light.png"),
  );
}

export function createAppTray(
  iconDir: string,
  actions: { show: () => void; quit: () => void },
): AppTray {
  const tray = new Tray(trayIcon(iconDir));
  tray.setToolTip("Liner");
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: "Show Liner", click: actions.show },
      { type: "separator" },
      { label: "Quit Liner", click: actions.quit },
    ]),
  );
  tray.on("click", actions.show);
  const followTheme = () => {
    if (!tray.isDestroyed()) tray.setImage(trayIcon(iconDir));
  };
  nativeTheme.on("updated", followTheme);
  return {
    destroy() {
      nativeTheme.removeListener("updated", followTheme);
      tray.destroy();
    },
  };
}

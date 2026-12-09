import { app, nativeImage, type BrowserWindow } from "electron";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import { handleTrusted } from "./ipc-guard.js";
import { execFile } from "./spawn-tracker.js";
import { logger } from "./logger.js";
import { bestEffort, bestEffortAsync } from "./best-effort.js";

export function registerAppIconIpc(getMainWindow: () => BrowserWindow | null) {
  let lastIconBytes: Buffer | null = null;
  let linuxIconTask: Promise<void> = Promise.resolve();

  //
  const HICON_SIZES = [16, 32, 48, 64, 128, 256, 512] as const;

  const linuxDataHome = () =>
    process.env.XDG_DATA_HOME && path.isAbsolute(process.env.XDG_DATA_HOME)
      ? process.env.XDG_DATA_HOME
      : path.join(os.homedir(), ".local", "share");

  const appIconPaths = (iconName: string) =>
    HICON_SIZES.map((size) => {
      const dir = path.join(
        linuxDataHome(),
        "icons",
        "hicolor",
        `${size}x${size}`,
        "apps",
      );
      return { size, dir, file: path.join(dir, `${iconName}.png`) };
    });

  const refreshLinuxIconCaches = () => {
    const dataHome = linuxDataHome();
    const tryOnce = (cmd: string, args: string[]) => {
      bestEffort(() => execFile(cmd, args, { timeout: 5000 }, () => {}));
    };
    tryOnce("gtk-update-icon-cache", [
      "-f",
      "-t",
      path.join(dataHome, "icons", "hicolor"),
    ]);
  };

  const resolveLinuxDesktopIconName = async (): Promise<string> => {
    try {
      const raw = await fs.promises.readFile(
        path.join(app.getAppPath(), "package.json"),
        "utf8",
      );
      const desktopName = JSON.parse(raw)?.desktopName as unknown;
      if (typeof desktopName === "string" && desktopName.trim()) {
        return desktopName.trim();
      }
    } catch (error) {
      logger.warn("app-icon", "reading desktop name failed:", error);
    }
    return "liner";
  };

  const installLinuxAppIcon = async (iconName: string, png: Buffer) => {
    const source = nativeImage.createFromBuffer(png);
    if (source.isEmpty()) return;
    for (const { size, dir, file } of appIconPaths(iconName)) {
      await fs.promises.mkdir(dir, { recursive: true });
      if (size === 512) {
        await fs.promises.writeFile(file, png);
      } else {
        await fs.promises.writeFile(
          file,
          source.resize({ width: size, height: size, quality: "best" }).toPNG(),
        );
      }
    }
    refreshLinuxIconCaches();
  };

  const removeLinuxAppIcon = async (iconName: string) => {
    let removedAny = false;
    for (const { file } of appIconPaths(iconName)) {
      await bestEffortAsync(async () => {
        await fs.promises.access(file);
        removedAny = true;
        await fs.promises.rm(file, { force: true });
      });
    }
    if (removedAny) refreshLinuxIconCaches();
  };

  handleTrusted(
    "app:set-icon",
    async (_event, dataUrl: string, options?: { isDefault?: boolean }) => {
      const mainWindow = getMainWindow();
      if (!mainWindow || !dataUrl) return;
      try {
        const icon = nativeImage.createFromDataURL(dataUrl);
        if (!icon.isEmpty()) {
          mainWindow.setIcon(icon);
          if (
            process.platform === "darwin" &&
            app.dock &&
            !options?.isDefault
          ) {
            app.dock.setIcon(icon);
          }
          if (process.platform === "linux" && app.isPackaged) {
            const png = /^data:image\/png;base64,(.+)$/.exec(dataUrl)?.[1];
            if (png) {
              const bytes = Buffer.from(png, "base64");
              const runIconTask = async () => {
                try {
                  if (options?.isDefault) {
                    lastIconBytes = null;
                    await removeLinuxAppIcon(
                      await resolveLinuxDesktopIconName(),
                    );
                  } else if (!lastIconBytes || !lastIconBytes.equals(bytes)) {
                    lastIconBytes = bytes;
                    await installLinuxAppIcon(
                      await resolveLinuxDesktopIconName(),
                      bytes,
                    );
                  }
                } catch (err) {
                  logger.error("icon", "set-icon error:", err);
                }
              };
              linuxIconTask = linuxIconTask.then(runIconTask);
            }
          }
        }
      } catch (err) {
        logger.error("icon", "set-icon error:", err);
      }
    },
  );
}

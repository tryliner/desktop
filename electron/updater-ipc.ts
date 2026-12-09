import { app, type BrowserWindow } from "electron";
import { autoUpdater } from "electron-updater";
import { UPDATES_DISABLED } from "./channel.js";
import { errorText } from "./errors.js";
import { handleTrusted } from "./ipc-guard.js";

export function registerUpdaterIpc(getMainWindow: () => BrowserWindow | null) {
  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;
  autoUpdater.allowPrerelease = false;
  autoUpdater.allowDowngrade = false;

  autoUpdater.on("update-available", (info) => {
    getMainWindow()?.webContents.send("updater:update-available", {
      version: info.version,
      releaseDate: info.releaseDate,
      releaseNotes:
        typeof info.releaseNotes === "string" ? info.releaseNotes : undefined,
    });
  });

  autoUpdater.on("download-progress", (progressObj) => {
    getMainWindow()?.webContents.send("updater:download-progress", {
      percent: Math.round(progressObj.percent * 10) / 10,
      transferred: progressObj.transferred,
      total: progressObj.total,
      bytesPerSecond: progressObj.bytesPerSecond,
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    getMainWindow()?.webContents.send("updater:update-downloaded", {
      version: info.version,
    });
  });

  autoUpdater.on("error", (err) => {
    console.error(
      "\x1b[31m updater \x1b[0m autoUpdater error:",
      err?.message || err,
    );
    getMainWindow()?.webContents.send("updater:error", {
      message: err?.message || "Update check failed",
    });
  });

  handleTrusted("updater:check-for-updates", async () => {
    if (!app.isPackaged) {
      return { available: false, error: "Updater is disabled in dev mode" };
    }
    if (UPDATES_DISABLED) {
      return { available: false, error: "Updates are off in this build" };
    }
    try {
      const result = await autoUpdater.checkForUpdates();
      return {
        available: Boolean(
          result?.updateInfo?.version &&
          result.updateInfo.version !== app.getVersion(),
        ),
        version: result?.updateInfo?.version,
        releaseNotes:
          typeof result?.updateInfo?.releaseNotes === "string"
            ? result.updateInfo.releaseNotes
            : undefined,
      };
    } catch (err) {
      return {
        available: false,
        error: errorText(err) || "Failed to check for updates",
      };
    }
  });

  handleTrusted("updater:download-update", async () => {
    if (!app.isPackaged) {
      return { success: false, error: "Updater is disabled in dev mode" };
    }
    try {
      await autoUpdater.downloadUpdate();
      return { success: true };
    } catch (err) {
      return {
        success: false,
        error: errorText(err) || "Failed to download update",
      };
    }
  });

  handleTrusted("updater:quit-and-install", () => {
    setImmediate(() => {
      autoUpdater.quitAndInstall(false, true);
    });
    return true;
  });

  if (app.isPackaged && !UPDATES_DISABLED) {
    setTimeout(() => {
      autoUpdater.checkForUpdates().catch((err) => {
        console.error(
          "\x1b[31m updater \x1b[0m background check error:",
          err?.message || err,
        );
      });
    }, 4000);
  }
}

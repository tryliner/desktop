import { app, session, shell } from "electron";
import fs from "node:fs";
import { handleTrusted } from "./ipc-guard.js";
import { logger } from "./logger.js";

export function registerDownloadsIpc() {
  let lastSavedExportPath: string | null = null;

  session.defaultSession.on("will-download", (_event, item) => {
    item.once("done", (_e, state) => {
      if (state === "completed") {
        lastSavedExportPath = item.getSavePath();
      }
    });
  });

  const revealExportOrDownloads = async () => {
    try {
      if (lastSavedExportPath && fs.existsSync(lastSavedExportPath)) {
        shell.showItemInFolder(lastSavedExportPath);
        return true;
      }
      const error = await shell.openPath(app.getPath("downloads"));
      return error === "";
    } catch (err) {
      logger.error("shell", "open-export-folder error:", err);
      return false;
    }
  };

  handleTrusted("shell:open-downloads", () => revealExportOrDownloads());

  handleTrusted("shell:open-export-folder", () => revealExportOrDownloads());
}

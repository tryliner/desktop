import {
  enabledExtensions,
  saveExtensionSelection,
} from "./extension-selection.js";
import { app } from "electron";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { handleTrusted } from "./ipc-guard.js";

export const extensionPackInstalled =
  app.isPackaged &&
  fs.existsSync(path.join(process.resourcesPath, "liner-extension-pack.json"));

export function registerExtensionInstaller(restart: () => void) {
  handleTrusted("extensions:apply", (_event, selection: unknown) => {
    saveExtensionSelection(selection);
    setTimeout(restart, 250);
  });
  handleTrusted("extensions:status", () => ({
    installed: extensionPackInstalled,
    enabledFeatures: enabledExtensions,
    supported: process.platform === "win32",
    configure: process.argv.includes("--liner-extensions"),
  }));
  handleTrusted(
    "extensions:open-installer",
    async (_event, source: unknown) => {
      if (process.platform !== "win32")
        throw new Error("The extension installer currently supports Windows.");
      if (typeof source !== "string" || source.length > 2048)
        throw new Error("Invalid package link.");
      if (source) {
        const url = new URL(source);
        if (url.protocol !== "https:" || url.username || url.password)
          throw new Error("Use an HTTPS package link.");
      }
      const script = app.isPackaged
        ? path.join(process.resourcesPath, "extensions", "install.ps1")
        : path.join(app.getAppPath(), "scripts", "extensions", "install.ps1");
      const folder = fs.mkdtempSync(
        path.join(os.tmpdir(), "liner-extension-cli-"),
      );
      const copy = path.join(folder, "install.ps1");
      fs.copyFileSync(script, copy);
      const request = path.join(folder, "request.json");
      fs.writeFileSync(
        request,
        JSON.stringify({
          manifestUrl: source,
          linerPath: app.isPackaged ? path.dirname(app.getPath("exe")) : "",
        }),
      );
      const systemRoot = process.env.SystemRoot || "C:\\Windows";
      const powershell = path.join(
        systemRoot,
        "System32",
        "WindowsPowerShell",
        "v1.0",
        "powershell.exe",
      );
      await new Promise<void>((resolve, reject) => {
        const child = spawn(
          powershell,
          [
            "-NoProfile",
            "-STA",
            "-ExecutionPolicy",
            "Bypass",
            "-NoExit",
            "-File",
            copy,
            "-RequestFile",
            request,
          ],
          {
            detached: true,
            stdio: "ignore",
            windowsHide: false,
          },
        );
        child.once("error", reject);
        child.once("spawn", () => {
          child.unref();
          resolve();
        });
      });
    },
  );
}

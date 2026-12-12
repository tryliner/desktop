import fs from "node:fs";
import path from "node:path";

export type TrayPrefs = { minimizeToTray: boolean };

export function parseTrayPrefs(raw: unknown): TrayPrefs {
  if (!raw || typeof raw !== "object") return { minimizeToTray: false };
  return {
    minimizeToTray: (raw as Record<string, unknown>).minimizeToTray === true,
  };
}

export function createTrayPrefsStore(filePath: string) {
  let prefs = load();

  function load(): TrayPrefs {
    try {
      return parseTrayPrefs(JSON.parse(fs.readFileSync(filePath, "utf8")));
    } catch {
      return { minimizeToTray: false };
    }
  }

  return {
    minimizeToTray: () => prefs.minimizeToTray,
    setMinimizeToTray(enabled: boolean) {
      prefs = { minimizeToTray: enabled };
      try {
        fs.mkdirSync(path.dirname(filePath), { recursive: true });
        fs.writeFileSync(filePath, JSON.stringify(prefs));
      } catch (error) {
        console.warn("tray prefs save failed", error);
      }
      return prefs.minimizeToTray;
    },
  };
}

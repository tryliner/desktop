import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createTrayPrefsStore, parseTrayPrefs } from "./tray-prefs";

describe("parseTrayPrefs", () => {
  it("defaults to off for garbage", () => {
    expect(parseTrayPrefs(null)).toEqual({ minimizeToTray: false });
    expect(parseTrayPrefs("x")).toEqual({ minimizeToTray: false });
    expect(parseTrayPrefs({ minimizeToTray: "yes" })).toEqual({
      minimizeToTray: false,
    });
  });

  it("keeps a saved true", () => {
    expect(parseTrayPrefs({ minimizeToTray: true })).toEqual({
      minimizeToTray: true,
    });
  });
});

describe("createTrayPrefsStore", () => {
  const dirs: string[] = [];
  const tempFile = () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "liner-tray-"));
    dirs.push(dir);
    return path.join(dir, "tray.json");
  };

  afterEach(() => {
    for (const dir of dirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("is off without a file", () => {
    expect(createTrayPrefsStore(tempFile()).minimizeToTray()).toBe(false);
  });

  it("saves the choice for the next start", () => {
    const file = tempFile();
    expect(createTrayPrefsStore(file).setMinimizeToTray(true)).toBe(true);
    expect(createTrayPrefsStore(file).minimizeToTray()).toBe(true);
    createTrayPrefsStore(file).setMinimizeToTray(false);
    expect(createTrayPrefsStore(file).minimizeToTray()).toBe(false);
  });

  it("keeps the old value when saving fails", () => {
    const dir = path.dirname(tempFile());
    const store = createTrayPrefsStore(dir);
    expect(() => store.setMinimizeToTray(true)).toThrow();
    expect(store.minimizeToTray()).toBe(false);
  });
});

import { app } from "electron";
import path from "node:path";
import fs from "node:fs";
import {
  sanitizeMediaBindings,
  type MediaShortcutBindings,
} from "./mediaShortcuts.js";
import { normalizeShortcut } from "./overlay-shortcut.js";
import { logger } from "./logger.js";

export type OverlayPosition = "top-left" | "top-center" | "top-right";

export interface OverlaySettings {
  enabled: boolean;
  position: OverlayPosition;
  shortcut: string;
  likeShortcut?: string;
  mediaShortcuts?: MediaShortcutBindings;
  volumeHoldRepeats?: boolean;
  autoShowOnMinimize: boolean;
  alwaysOnTop: boolean;
  autoShowOnBlur?: boolean;
  rememberPosition?: boolean;
  customPosition?: { x: number; y: number } | null;
}

export type StoredOverlaySettings = Partial<
  Omit<OverlaySettings, "mediaShortcuts" | "customPosition">
> & {
  mediaShortcuts: MediaShortcutBindings;
  customPosition?: { x: number; y: number };
};

function settingsFilePath(): string {
  try {
    return path.join(app.getPath("userData"), "overlay-settings.json");
  } catch {
    return "";
  }
}

export function readOverlaySettings(): StoredOverlaySettings | null {
  try {
    const filePath = settingsFilePath();
    if (!filePath || !fs.existsSync(filePath)) return null;
    const data = JSON.parse(fs.readFileSync(filePath, "utf-8"));
    const stored: StoredOverlaySettings = {
      mediaShortcuts: sanitizeMediaBindings(
        data.mediaShortcuts,
        normalizeShortcut,
      ),
    };
    if (typeof data.enabled === "boolean") stored.enabled = data.enabled;
    if (
      data.position === "top-left" ||
      data.position === "top-center" ||
      data.position === "top-right"
    ) {
      stored.position = data.position;
    }
    if (typeof data.shortcut === "string" && data.shortcut.trim()) {
      stored.shortcut = data.shortcut.trim();
    }
    if (typeof data.likeShortcut === "string" && data.likeShortcut.trim()) {
      stored.likeShortcut = data.likeShortcut.trim();
    }
    if (typeof data.volumeHoldRepeats === "boolean") {
      stored.volumeHoldRepeats = data.volumeHoldRepeats;
    }
    if (typeof data.autoShowOnMinimize === "boolean") {
      stored.autoShowOnMinimize = data.autoShowOnMinimize;
    }
    if (typeof data.alwaysOnTop === "boolean") {
      stored.alwaysOnTop = data.alwaysOnTop;
    }
    if (typeof data.autoShowOnBlur === "boolean") {
      stored.autoShowOnBlur = data.autoShowOnBlur;
    }
    if (typeof data.rememberPosition === "boolean") {
      stored.rememberPosition = data.rememberPosition;
    }
    const saved = data.customPosition;
    if (
      stored.rememberPosition &&
      saved &&
      Number.isFinite(saved.x) &&
      Number.isFinite(saved.y)
    ) {
      stored.customPosition = { x: saved.x, y: saved.y };
    }
    return stored;
  } catch (e) {
    logger.warn("overlay", "Could not read overlay-settings.json:", e);
    return null;
  }
}

export function writeOverlaySettings(data: OverlaySettings) {
  try {
    const filePath = settingsFilePath();
    if (!filePath) return;
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf-8");
  } catch (e) {
    logger.warn("overlay", "Could not write overlay-settings.json:", e);
  }
}

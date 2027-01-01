import { logger } from "@/shared/utils/logger";
import { api } from "@/shared/api";
import { getValidAccessToken } from "@/shared/api/auth-session";
import { lyricsCache } from "@/shared/lyrics/store/lyricsCache";
import {
  markAllLyricsStale,
  markLyricsStale,
} from "@/shared/lyrics/store/lyricsLibrary";
import { syncLyricsChanges } from "@/shared/lyrics/engine/lyricsChanges";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { bestEffort } from "@/shared/lib/bestEffort";

const CURSOR_KEY = "liner_lyrics_changes_cursor_v3";
const FIRST_CHECK_DELAY_MS = 20 * 1000;
const CHECK_EVERY_MS = 30 * 60 * 1000;

let started = false;
let running = false;

function readCursor(): string | null {
  try {
    return localStorage.getItem(CURSOR_KEY);
  } catch {
    return null;
  }
}

function writeCursor(value: string) {
  bestEffort(() => localStorage.setItem(CURSOR_KEY, value));
}

async function check() {
  if (running || navigator.onLine === false) return;
  running = true;
  try {
    if (!(await getValidAccessToken())) return;
    await syncLyricsChanges({
      fetchChanges: (since) => api.lyricsChangesSince(since),
      markStale: (ids) => markLyricsStale(ids),
      markAllStale: () => markAllLyricsStale(),
      forgetMemory: (ids) => ids.forEach((id) => lyricsCache.delete(id)),
      forgetAllMemory: () => lyricsCache.clear(),
      refreshCurrent: (ids) => playerEngine.refreshLyricsOf(ids),
      readCursor,
      writeCursor,
      now: () => Date.now(),
    });
  } catch (error) {
    logger.warn("lyrics-sync", "sync failed:", error);
  } finally {
    running = false;
  }
}

export function initLyricsChangeSync() {
  if (started || typeof window === "undefined") return;
  started = true;
  window.setTimeout(() => void check(), FIRST_CHECK_DELAY_MS);
  window.setInterval(() => void check(), CHECK_EVERY_MS);
  window.addEventListener("online", () => void check());
}

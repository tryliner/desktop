import { debouncedStorage } from "@/shared/utils/storage";
import type { PlayerState } from "./playerStoreTypes";

const PLAYER_RESUME_STORAGE_KEY = "liner_player_resume_v1";
const RESUME_SAVE_INTERVAL_MS = 10_000;

interface ResumePosition {
  trackId: string;
  positionMs: number;
}

export function readResumePosition(): ResumePosition | null {
  try {
    const raw = debouncedStorage.getItem(PLAYER_RESUME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ResumePosition> | null;
    if (
      typeof parsed?.trackId !== "string" ||
      typeof parsed.positionMs !== "number" ||
      !Number.isFinite(parsed.positionMs)
    ) {
      return null;
    }
    return { trackId: parsed.trackId, positionMs: parsed.positionMs };
  } catch {
    return null;
  }
}

let lastResumeSavedAt = 0;
let lastResumeValue: string | null = null;

function saveResumePosition(state: PlayerState) {
  lastResumeSavedAt = Date.now();
  if (state.defaultPlaybackContext !== "resume" || !state.currentTrack) {
    if (lastResumeValue !== "") {
      lastResumeValue = "";
      debouncedStorage.removeItem(PLAYER_RESUME_STORAGE_KEY);
    }
    return;
  }
  const value = JSON.stringify({
    trackId: state.currentTrack.id,
    positionMs: Math.max(0, Math.round(state.positionMs)),
  });
  if (value === lastResumeValue) return;
  lastResumeValue = value;
  debouncedStorage.setItem(PLAYER_RESUME_STORAGE_KEY, value);
}

interface PlayerStateSource {
  getState: () => PlayerState;
  subscribe: (
    listener: (state: PlayerState, prev: PlayerState) => void,
  ) => unknown;
}

export function installResumePersistence(store: PlayerStateSource): void {
  store.subscribe((state, prev) => {
    if (
      state.currentTrack?.id !== prev.currentTrack?.id ||
      state.status !== prev.status ||
      state.defaultPlaybackContext !== prev.defaultPlaybackContext
    ) {
      saveResumePosition(state);
      return;
    }
    if (
      state.positionMs !== prev.positionMs &&
      Date.now() - lastResumeSavedAt >= RESUME_SAVE_INTERVAL_MS
    ) {
      saveResumePosition(state);
    }
  });

  if (typeof window !== "undefined") {
    window.addEventListener("beforeunload", () => {
      saveResumePosition(store.getState());
      debouncedStorage.flush();
    });
  }
}

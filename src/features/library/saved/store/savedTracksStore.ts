import { create } from "zustand";
import {
  savedRecordToTrack,
  setSavedTrackIndex,
  type SavedTrackRecord,
} from "@/shared/media/saved";
import type { Track } from "@/shared/types";
import { usePlayerStore } from "@/features/player/store/playerStore";
import { playerEngine } from "@/features/player/engine/playerEngine";
import type { StoredClaims, SyncStatus } from "../engine/savedTrackSync";
import {
  parseSignOutChoice,
  type SignOutChoice,
} from "../engine/signOutChoice";

export const SAVE_LIKED_ENABLED_KEY = "liner_save_liked_enabled";
export const SAVED_LIMIT_KEY = "liner_saved_limit_bytes";
export const SAVED_CLAIMS_KEY = "liner_saved_claims_v1";
export const SIGN_OUT_CHOICE_KEY = "liner_saved_sign_out_choice";

export const DEFAULT_SAVED_LIMIT_BYTES = 5 * 1024 * 1024 * 1024;

type LoadState = "idle" | "loading" | "ready" | "unavailable";

interface SavedTracksState {
  records: SavedTrackRecord[];
  tracks: Track[];
  sharedCount: number;
  loadState: LoadState;
  enabled: boolean;
  signOutChoice: SignOutChoice;
  signOutAnswer: boolean | null;
  limitBytes: number;
  status: SyncStatus;
  setEnabled: (enabled: boolean) => void;
  setSignOutChoice: (choice: SignOutChoice) => void;
  answerSignOut: (keep: boolean, remember: boolean) => void;
  setLimitBytes: (bytes: number) => void;
  removeAll: () => Promise<number>;
  removeShared: () => Promise<number>;
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {}
}

function readEnabled(): boolean {
  return readStorage(SAVE_LIKED_ENABLED_KEY) !== "0";
}

function readSignOutChoice(): SignOutChoice {
  return parseSignOutChoice(readStorage(SIGN_OUT_CHOICE_KEY));
}

export function readClaims(accountId: string | null): StoredClaims {
  const raw = readStorage(SAVED_CLAIMS_KEY);
  if (raw === null) return accountId ? "all" : [];
  try {
    const parsed = JSON.parse(raw) as {
      accountId?: unknown;
      trackIds?: unknown;
    } | null;
    if (!parsed || parsed.accountId !== accountId) return [];
    return Array.isArray(parsed.trackIds)
      ? parsed.trackIds.filter(
          (id): id is string => typeof id === "string" && id.length > 0,
        )
      : [];
  } catch {
    return [];
  }
}

export function writeClaims(accountId: string | null, trackIds: string[]) {
  writeStorage(SAVED_CLAIMS_KEY, JSON.stringify({ accountId, trackIds }));
}

function readLimit(): number {
  const parsed = Number(readStorage(SAVED_LIMIT_KEY));
  return readStorage(SAVED_LIMIT_KEY) !== null && Number.isFinite(parsed)
    ? Math.max(0, parsed)
    : DEFAULT_SAVED_LIMIT_BYTES;
}

const newestFirst = (records: SavedTrackRecord[]) =>
  [...records].sort((a, b) => b.savedAt - a.savedAt);

const withTracks = (records: SavedTrackRecord[], sharedCount = 0) => {
  const sorted = newestFirst(records);
  setSavedTrackIndex(sorted);
  return {
    records: sorted,
    tracks: sorted.map(savedRecordToTrack),
    sharedCount,
  };
};

export const useSavedTracksStore = create<SavedTracksState>((set, get) => ({
  records: [],
  tracks: [],
  sharedCount: 0,
  loadState: "unavailable",
  enabled: readEnabled(),
  signOutChoice: readSignOutChoice(),
  signOutAnswer: null,
  limitBytes: readLimit(),
  status: { phase: "starting", pending: 0 },

  setEnabled: (enabled) => {
    writeStorage(SAVE_LIKED_ENABLED_KEY, enabled ? "1" : "0");
    set({ enabled });
  },

  setSignOutChoice: (choice) => {
    writeStorage(SIGN_OUT_CHOICE_KEY, choice);
    set({ signOutChoice: choice });
  },

  answerSignOut: (keep, remember) => {
    set({ signOutAnswer: keep });
    if (remember) get().setSignOutChoice(keep ? "keep" : "remove");
  },

  setLimitBytes: (bytes) => {
    writeStorage(SAVED_LIMIT_KEY, String(bytes));
    set({ limitBytes: bytes });
  },

  removeAll: async () => {
    const current = usePlayerStore.getState().currentTrack?.id;
    const removing = get().records.map((record) => record.trackId);
    writeStorage(SAVE_LIKED_ENABLED_KEY, "0");
    set({ enabled: false, ...withTracks([], get().sharedCount) });
    if (current && removing.includes(current))
      await playerEngine.stopAndClear().catch(() => {});
    return removing.length;
  },

  removeShared: async () => {
    const count = get().sharedCount;
    set({ sharedCount: 0 });
    return count;
  },
}));

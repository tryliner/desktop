import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { WaveDiscovery } from "@/shared/api";
import { debouncedStorage } from "@/shared/utils/storage";

interface WavePrefsSnapshot {
  userId: string | null;
  styleId: string | null;
  discovery: WaveDiscovery;
}

interface WavePrefsState extends WavePrefsSnapshot {
  setPrefs: (
    userId: string,
    styleId: string | null,
    discovery: WaveDiscovery,
  ) => void;
}

const EMPTY: WavePrefsSnapshot = {
  userId: null,
  styleId: null,
  discovery: "balanced",
};

export const useWavePrefsStore = create<WavePrefsState>()(
  persist(
    (set) => ({
      ...EMPTY,
      setPrefs: (userId, styleId, discovery) =>
        set({ userId, styleId, discovery }),
    }),
    {
      name: "liner_wave_prefs_v2",
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (state): WavePrefsSnapshot => ({
        userId: state.userId,
        styleId: state.styleId,
        discovery: state.discovery,
      }),
    },
  ),
);

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { WaveDiscovery, WaveLanguage } from "@/shared/api";
import { debouncedStorage } from "@/shared/utils/storage";

interface WavePrefsSnapshot {
  userId: string | null;
  styleId: string | null;
  discovery: WaveDiscovery;
  artists: { id: string; name: string; imageUrl?: string | null }[];
  language: WaveLanguage | null;
}

interface WavePrefsState extends WavePrefsSnapshot {
  setPrefs: (
    userId: string,
    styleId: string | null,
    discovery: WaveDiscovery,
    artists: WavePrefsSnapshot["artists"],
    language: WaveLanguage | null,
  ) => void;
}

const EMPTY: WavePrefsSnapshot = {
  userId: null,
  styleId: null,
  discovery: "balanced",
  artists: [],
  language: null,
};

export const useWavePrefsStore = create<WavePrefsState>()(
  persist(
    (set) => ({
      ...EMPTY,
      setPrefs: (userId, styleId, discovery, artists, language) =>
        set({ userId, styleId, discovery, artists, language }),
    }),
    {
      name: "liner_wave_prefs_v2",
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (state): WavePrefsSnapshot => ({
        userId: state.userId,
        styleId: state.styleId,
        discovery: state.discovery,
        artists: state.artists,
        language: state.language,
      }),
    },
  ),
);

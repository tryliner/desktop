import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { debouncedStorage } from "@/shared/utils/storage";

export interface AudioPrefsState {
  preferOfficialAudio: boolean;
  setPreferOfficialAudio: (enabled: boolean) => void;
}

const DEFAULT_PREFER_OFFICIAL_AUDIO = false;
export const AUDIO_PREFS_STORAGE_KEY = "liner_audio_prefs_v1";

export const useAudioPrefsStore = create<AudioPrefsState>()(
  persist(
    (set) => ({
      preferOfficialAudio: DEFAULT_PREFER_OFFICIAL_AUDIO,
      setPreferOfficialAudio: (preferOfficialAudio) =>
        set({ preferOfficialAudio }),
    }),
    {
      name: AUDIO_PREFS_STORAGE_KEY,
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (state) => ({
        preferOfficialAudio: state.preferOfficialAudio,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as { preferOfficialAudio?: unknown };
        return {
          ...current,
          preferOfficialAudio:
            typeof saved.preferOfficialAudio === "boolean"
              ? saved.preferOfficialAudio
              : DEFAULT_PREFER_OFFICIAL_AUDIO,
        };
      },
    },
  ),
);

export function prefersOfficialAudio(): boolean {
  return useAudioPrefsStore.getState().preferOfficialAudio;
}

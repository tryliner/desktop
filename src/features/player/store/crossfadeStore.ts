import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { debouncedStorage } from "@/shared/utils/storage";
import { clampCrossfadeSeconds } from "../engine/crossfade";

interface CrossfadeState {
  enabled: boolean;
  seconds: number;
  setEnabled: (enabled: boolean) => void;
  setSeconds: (seconds: number) => void;
}

export const useCrossfadeStore = create<CrossfadeState>()(
  persist(
    (set) => ({
      enabled: false,
      seconds: clampCrossfadeSeconds(undefined),
      setEnabled: (enabled) => set({ enabled }),
      setSeconds: (seconds) => set({ seconds: clampCrossfadeSeconds(seconds) }),
    }),
    {
      name: "liner_crossfade_v1",
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (state) => ({
        enabled: state.enabled,
        seconds: state.seconds,
      }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as {
          enabled?: unknown;
          seconds?: unknown;
        };
        return {
          ...current,
          enabled: saved.enabled === true,
          seconds: clampCrossfadeSeconds(saved.seconds),
        };
      },
    },
  ),
);

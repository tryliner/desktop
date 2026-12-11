import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { debouncedStorage } from "@/shared/utils/storage";

interface MotionPrefsState {
  /** search and the eq / speed popups grow out of the button that opened them */
  popupMorph: boolean;
  setPopupMorph: (enabled: boolean) => void;
}

const DEFAULT_POPUP_MORPH = true;

export const useMotionPrefsStore = create<MotionPrefsState>()(
  persist(
    (set) => ({
      popupMorph: DEFAULT_POPUP_MORPH,
      setPopupMorph: (popupMorph) => set({ popupMorph }),
    }),
    {
      name: "liner_motion_prefs_v1",
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (state) => ({ popupMorph: state.popupMorph }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as { popupMorph?: unknown };
        return {
          ...current,
          popupMorph:
            typeof saved.popupMorph === "boolean"
              ? saved.popupMorph
              : DEFAULT_POPUP_MORPH,
        };
      },
    },
  ),
);

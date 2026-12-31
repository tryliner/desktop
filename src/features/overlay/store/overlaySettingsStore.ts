import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { OverlayPosition, OverlaySettings } from "../contracts";
import { normalizeShortcutToEnglish } from "../lib/shortcutUtils";

interface OverlaySettingsState extends OverlaySettings {
  setEnabled: (enabled: boolean) => void;
  setPosition: (position: OverlayPosition) => void;
  setShortcut: (shortcut: string) => void;
  setAutoShowOnMinimize: (autoShowOnMinimize: boolean) => void;
  setAlwaysOnTop: (alwaysOnTop: boolean) => void;
  /** the pixel mascot easter egg on the overlay's lyrics tray (off until switched on) */
  mascot: boolean;
  /** its switch shows in the overlay settings once found (five clicks on the overlay tab) */
  mascotUnlocked: boolean;
  setMascot: (mascot: boolean) => void;
  setAutoShowOnBlur: (autoShowOnBlur: boolean) => void;
  setRememberPosition: (rememberPosition: boolean) => void;
  setClickThrough: (clickThrough: boolean) => void;
  /** the lyrics tray under the overlay card (the overlay page gets it with the player state) */
  showLyrics: boolean;
  setShowLyrics: (showLyrics: boolean) => void;
  openMainOnDoubleClick: boolean;
  setOpenMainOnDoubleClick: (openMainOnDoubleClick: boolean) => void;
  unlockMascot: () => void;
}

const DEFAULT_SETTINGS: OverlaySettings = {
  enabled: true,
  position: "top-center",
  shortcut: "Alt+Shift+O",
  autoShowOnMinimize: true,
  alwaysOnTop: true,
  autoShowOnBlur: false,
  rememberPosition: false,
  clickThrough: false,
};

function notifyElectron(patch: Partial<OverlaySettings>) {
  if (
    typeof window !== "undefined" &&
    window.linerElectron?.updateOverlaySettings
  ) {
    window.linerElectron.updateOverlaySettings(patch);
  }
}

export const useOverlaySettingsStore = create<OverlaySettingsState>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      setEnabled: (enabled) => {
        set({ enabled });
        notifyElectron({ enabled });
      },
      setPosition: (position) => {
        set({ position });
        notifyElectron({ position });
      },
      setShortcut: (rawShortcut) => {
        const shortcut =
          normalizeShortcutToEnglish(rawShortcut) || DEFAULT_SETTINGS.shortcut;
        set({ shortcut });
        notifyElectron({ shortcut });
      },
      setAutoShowOnMinimize: (autoShowOnMinimize) => {
        set({ autoShowOnMinimize });
        notifyElectron({ autoShowOnMinimize });
      },
      setAlwaysOnTop: (alwaysOnTop) => {
        set({ alwaysOnTop });
        notifyElectron({ alwaysOnTop });
      },
      // the overlay page gets it with the player state (useOverlaySync), not through electron
      setAutoShowOnBlur: (autoShowOnBlur) => {
        set({ autoShowOnBlur });
        notifyElectron({ autoShowOnBlur });
      },
      setRememberPosition: (rememberPosition) => {
        set({ rememberPosition });
        notifyElectron({ rememberPosition });
      },
      setClickThrough: (clickThrough) => {
        set({ clickThrough });
        notifyElectron({ clickThrough });
      },
      showLyrics: true,
      setShowLyrics: (showLyrics) => set({ showLyrics }),
      openMainOnDoubleClick: true,
      setOpenMainOnDoubleClick: (openMainOnDoubleClick) =>
        set({ openMainOnDoubleClick }),
      mascot: false,
      mascotUnlocked: false,
      setMascot: (mascot) => set({ mascot }),
      unlockMascot: () => set({ mascotUnlocked: true }),
    }),
    {
      name: "liner_overlay_settings_v1",
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        if (state?.shortcut) {
          state.shortcut =
            normalizeShortcutToEnglish(state.shortcut) ||
            DEFAULT_SETTINGS.shortcut;
        }
      },
    },
  ),
);

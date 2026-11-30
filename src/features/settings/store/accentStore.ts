import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { debouncedStorage } from "@/shared/utils/storage";
import { DARK_INK, deepTone } from "../lib/accentTone";

export const ACCENT_COLORS = [
  "#FAFF6E",
  "#9FFF57",
  "#DCF4CA",
  "#508BFF",
  "#FBCAFF",
  "#CAFFE9",
  "#FF4545",
  "#8D76FF",
] as const;

export type AccentColor = (typeof ACCENT_COLORS)[number];

export const DEFAULT_ACCENT: AccentColor = "#DCF4CA";

function isAccentColor(value: unknown): value is AccentColor {
  return (
    typeof value === "string" &&
    (ACCENT_COLORS as readonly string[]).includes(value)
  );
}

export function accentTones(accent: AccentColor, dark: boolean) {
  if (dark) return { fill: accent, text: accent, ink: DARK_INK };
  if (accent === DEFAULT_ACCENT) {
    return { fill: "#c4e8a8", text: "#86b864", ink: DARK_INK };
  }
  const { color, ink } = deepTone(accent);
  return { fill: color, text: color, ink };
}

interface AccentState {
  accent: AccentColor;
  setAccent: (accent: AccentColor) => void;
}

export const useAccentStore = create<AccentState>()(
  persist(
    (set) => ({
      accent: DEFAULT_ACCENT,
      setAccent: (accent) => set({ accent }),
    }),
    {
      name: "liner_accent_v1",
      storage: createJSONStorage(() => debouncedStorage),
      partialize: (state) => ({ accent: state.accent }),
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as { accent?: unknown };
        return {
          ...current,
          accent: isAccentColor(saved.accent) ? saved.accent : DEFAULT_ACCENT,
        };
      },
    },
  ),
);

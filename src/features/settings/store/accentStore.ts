import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { debouncedStorage } from "@/shared/utils/storage";
import { isHexColor } from "@/shared/lib/hsvColor";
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

export type AccentColor = string;

export const MONO_ACCENT = "mono";
export const LEGACY_ACCENT = "#DCF4CA";
export const DEFAULT_ACCENT: AccentColor = MONO_ACCENT;

export function isPresetAccent(value: string): boolean {
  return (ACCENT_COLORS as readonly string[]).includes(value);
}

export function isCustomAccent(value: string): boolean {
  return isHexColor(value) && !isPresetAccent(value);
}

function isAccentColor(value: unknown): value is AccentColor {
  return value === MONO_ACCENT || isHexColor(value);
}

export function accentTones(accent: AccentColor, dark: boolean) {
  if (accent === MONO_ACCENT) {
    return dark
      ? { fill: "#ffffff", text: "#ffffff", ink: "#0a0a0a" }
      : { fill: "#111111", text: "#111111", ink: "#ffffff" };
  }
  if (dark) return { fill: accent, text: accent, ink: DARK_INK };
  if (accent === LEGACY_ACCENT) {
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
      setAccent: (accent) =>
        set({ accent: isAccentColor(accent) ? accent : DEFAULT_ACCENT }),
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

import { create } from "zustand";
import {
  DEFAULT_LYRICS_STYLE,
  isLyricsStyleId,
  type LyricsStyleId,
} from "../canvas/styles/catalog";

export const LYRICS_STYLE_PREFERENCES_KEY = "liner_lyrics_style_preferences_v1";

export interface LyricsStylePreferences {
  lyricsStyle: LyricsStyleId;
  lyricsScale: number;
  lyricsColor: string;
  useCustomLyricsColor: boolean;
  textGlow: boolean;
  glowSize: number;
  textShadow: boolean;
  shadowSize: number;
}

export const DEFAULT_LYRICS_STYLE_PREFERENCES: LyricsStylePreferences = {
  lyricsStyle: DEFAULT_LYRICS_STYLE,
  lyricsScale: 1,
  lyricsColor: "#ffffff",
  useCustomLyricsColor: false,
  textGlow: false,
  glowSize: 16,
  textShadow: false,
  shadowSize: 24,
};

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.min(max, Math.max(min, numeric));
}

export function normalizeLyricsStylePreferences(
  saved: unknown,
): LyricsStylePreferences {
  if (!saved || typeof saved !== "object") {
    return DEFAULT_LYRICS_STYLE_PREFERENCES;
  }
  const value = saved as Partial<LyricsStylePreferences>;
  return {
    lyricsStyle: isLyricsStyleId(value.lyricsStyle)
      ? value.lyricsStyle
      : DEFAULT_LYRICS_STYLE,
    lyricsScale: clampNumber(
      value.lyricsScale,
      0.65,
      1.45,
      DEFAULT_LYRICS_STYLE_PREFERENCES.lyricsScale,
    ),
    lyricsColor:
      typeof value.lyricsColor === "string" &&
      /^#[\da-f]{6}$/i.test(value.lyricsColor)
        ? value.lyricsColor
        : DEFAULT_LYRICS_STYLE_PREFERENCES.lyricsColor,
    useCustomLyricsColor:
      typeof value.useCustomLyricsColor === "boolean"
        ? value.useCustomLyricsColor
        : DEFAULT_LYRICS_STYLE_PREFERENCES.useCustomLyricsColor,
    textGlow:
      typeof value.textGlow === "boolean"
        ? value.textGlow
        : DEFAULT_LYRICS_STYLE_PREFERENCES.textGlow,
    glowSize: clampNumber(
      value.glowSize,
      0,
      36,
      DEFAULT_LYRICS_STYLE_PREFERENCES.glowSize,
    ),
    textShadow:
      typeof value.textShadow === "boolean"
        ? value.textShadow
        : DEFAULT_LYRICS_STYLE_PREFERENCES.textShadow,
    shadowSize: clampNumber(
      value.shadowSize,
      0,
      48,
      DEFAULT_LYRICS_STYLE_PREFERENCES.shadowSize,
    ),
  };
}

function readPreferences(): LyricsStylePreferences {
  try {
    if (typeof localStorage === "undefined") {
      return DEFAULT_LYRICS_STYLE_PREFERENCES;
    }
    return normalizeLyricsStylePreferences(
      JSON.parse(localStorage.getItem(LYRICS_STYLE_PREFERENCES_KEY) || "null"),
    );
  } catch {
    return DEFAULT_LYRICS_STYLE_PREFERENCES;
  }
}

function writePreferences(preferences: LyricsStylePreferences) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(
      LYRICS_STYLE_PREFERENCES_KEY,
      JSON.stringify(preferences),
    );
  } catch {
    // Ignore storage quota or restricted storage errors.
  }
}

interface LyricsStylePreferencesState extends LyricsStylePreferences {
  updatePreference: <K extends keyof LyricsStylePreferences>(
    key: K,
    value: LyricsStylePreferences[K],
  ) => void;
  resetCustomization: () => void;
  resetPreferences: () => void;
}

export const useLyricsStylePreferencesStore =
  create<LyricsStylePreferencesState>((set, get) => ({
    ...readPreferences(),
    updatePreference: (key, value) => {
      const preferences = normalizeLyricsStylePreferences({
        ...get(),
        [key]: value,
      });
      writePreferences(preferences);
      set(preferences);
    },
    resetCustomization: () => {
      const preferences: LyricsStylePreferences = {
        ...DEFAULT_LYRICS_STYLE_PREFERENCES,
        lyricsStyle: get().lyricsStyle,
      };
      writePreferences(preferences);
      set(preferences);
    },
    resetPreferences: () => {
      writePreferences(DEFAULT_LYRICS_STYLE_PREFERENCES);
      set(DEFAULT_LYRICS_STYLE_PREFERENCES);
    },
  }));

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key !== LYRICS_STYLE_PREFERENCES_KEY || event.newValue === null) {
      return;
    }
    try {
      const saved = normalizeLyricsStylePreferences(JSON.parse(event.newValue));
      useLyricsStylePreferencesStore.setState(saved);
    } catch {
      // Ignore invalid values written by another window.
    }
  });
}

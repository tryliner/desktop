import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_LYRICS_STYLE_PREFERENCES,
  LYRICS_STYLE_PREFERENCES_KEY,
  normalizeLyricsStylePreferences,
  useLyricsStylePreferencesStore,
} from "./lyricsStylePreferencesStore";

describe("lyricsStylePreferencesStore", () => {
  beforeEach(() => {
    localStorage.removeItem(LYRICS_STYLE_PREFERENCES_KEY);
    useLyricsStylePreferencesStore.getState().resetPreferences();
  });

  it("normalizes invalid values and clamps numeric bounds", () => {
    expect(normalizeLyricsStylePreferences(null)).toEqual(
      DEFAULT_LYRICS_STYLE_PREFERENCES,
    );

    expect(
      normalizeLyricsStylePreferences({
        lyricsStyle: "unknown-style",
        lyricsScale: 5,
        lyricsColor: "not-a-color",
        useCustomLyricsColor: true,
        textGlow: true,
        glowSize: 99,
        textShadow: true,
        shadowSize: -4,
      }),
    ).toEqual({
      lyricsStyle: "karaoke",
      lyricsScale: 1.45,
      lyricsColor: "#ffffff",
      useCustomLyricsColor: true,
      textGlow: true,
      glowSize: 36,
      textShadow: true,
      shadowSize: 0,
    });
  });

  it("persists updates to localStorage and resets customization without losing style", () => {
    const store = useLyricsStylePreferencesStore.getState();
    store.updatePreference("lyricsStyle", "neon");
    store.updatePreference("lyricsScale", 1.25);
    store.updatePreference("useCustomLyricsColor", true);
    store.updatePreference("lyricsColor", "#3fffe2");
    store.updatePreference("textGlow", true);
    store.updatePreference("glowSize", 24);
    store.updatePreference("textShadow", true);
    store.updatePreference("shadowSize", 30);

    const state = useLyricsStylePreferencesStore.getState();
    expect(state.lyricsStyle).toBe("neon");
    expect(state.lyricsScale).toBe(1.25);
    expect(state.useCustomLyricsColor).toBe(true);
    expect(state.lyricsColor).toBe("#3fffe2");
    expect(state.textGlow).toBe(true);
    expect(state.glowSize).toBe(24);
    expect(state.textShadow).toBe(true);
    expect(state.shadowSize).toBe(30);

    const persisted = JSON.parse(
      localStorage.getItem(LYRICS_STYLE_PREFERENCES_KEY) || "null",
    );
    expect(persisted.lyricsStyle).toBe("neon");
    expect(persisted.lyricsColor).toBe("#3fffe2");

    store.resetCustomization();
    const afterCustomizationReset = useLyricsStylePreferencesStore.getState();
    expect(afterCustomizationReset.lyricsStyle).toBe("neon");
    expect(afterCustomizationReset.useCustomLyricsColor).toBe(false);
    expect(afterCustomizationReset.lyricsScale).toBe(1);
    expect(afterCustomizationReset.textGlow).toBe(false);

    store.resetPreferences();
    expect(useLyricsStylePreferencesStore.getState().lyricsStyle).toBe(
      "karaoke",
    );
  });
});

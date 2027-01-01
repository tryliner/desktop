import { describe, expect, it } from "vitest";
import {
  DEFAULT_ACCENT,
  MONO_ACCENT,
  accentTones,
  isCustomAccent,
  useAccentStore,
} from "./accentStore";

describe("accent", () => {
  it("is white on dark and black on light by default", () => {
    expect(DEFAULT_ACCENT).toBe(MONO_ACCENT);
    expect(accentTones(MONO_ACCENT, true).fill).toBe("#ffffff");
    expect(accentTones(MONO_ACCENT, false).fill).toBe("#111111");
    expect(accentTones(MONO_ACCENT, true).ink).not.toBe(
      accentTones(MONO_ACCENT, true).fill,
    );
  });

  it("tells a custom color from the presets", () => {
    expect(isCustomAccent("#123456")).toBe(true);
    expect(isCustomAccent("#FF4545")).toBe(false);
    expect(isCustomAccent("mono")).toBe(false);
  });

  it("uses a custom color as it is on dark and deepens it on light", () => {
    expect(accentTones("#123456", true).fill).toBe("#123456");
    expect(accentTones("#123456", false).fill).toMatch(/^rgb\(/);
    expect(accentTones("#FF4545", true).ink).toBe("#10140d");
    expect(accentTones("#223344", true).ink).toBe("#10140d");
  });

  it("falls back to the default for a value that is not a color", () => {
    useAccentStore.getState().setAccent("#ABCDEF");
    expect(useAccentStore.getState().accent).toBe("#ABCDEF");
    useAccentStore.getState().setAccent("banana");
    expect(useAccentStore.getState().accent).toBe(DEFAULT_ACCENT);
  });
});

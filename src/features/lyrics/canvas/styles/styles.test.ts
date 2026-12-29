import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_LYRICS_STYLE,
  LYRICS_STYLES,
  PREVIEW_SAMPLE_LINES,
  getLyricsStyleById,
  isLyricsStyleId,
  renderStylizedScene,
} from "./index";
import type { LyricLineModel } from "../types";

function fakeContext(): CanvasRenderingContext2D {
  const gradient = { addColorStop: () => {} };
  return new Proxy({} as Record<string, unknown>, {
    get(target, key) {
      if (key in target) return target[key as string];
      if (key === "measureText") {
        return (text: string) => ({
          width: text.length * 14,
          fontBoundingBoxAscent: 24,
          fontBoundingBoxDescent: 6,
        });
      }
      if (key === "createLinearGradient" || key === "createRadialGradient") {
        return () => gradient;
      }
      return () => {};
    },
    set(target, key, value) {
      target[key as string] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

const INSTRUMENTAL_LINE: LyricLineModel = {
  startMs: 0,
  durationMs: 4000,
  endMs: 4000,
  nextStartMs: 4000,
  align: "center",
  rtl: false,
  instrumental: true,
  tokens: [],
  subtitle: null,
};

describe("lyrics styles catalog & renderer", () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => fakeContext() as never,
    );
  });

  it("registers unique valid style IDs with karaoke as default", () => {
    expect(DEFAULT_LYRICS_STYLE).toBe("karaoke");
    expect(LYRICS_STYLES.length).toBeGreaterThanOrEqual(30);
    const ids = new Set(LYRICS_STYLES.map((s) => s.id));
    expect(ids.size).toBe(LYRICS_STYLES.length);
    for (const style of LYRICS_STYLES) {
      expect(isLyricsStyleId(style.id)).toBe(true);
      expect(getLyricsStyleById(style.id).id).toBe(style.id);
    }
    expect(isLyricsStyleId("non-existent-style")).toBe(false);
    expect(isLyricsStyleId(123)).toBe(false);
  });

  it.each(LYRICS_STYLES.map((style) => [style.id]))(
    "renders %s cleanly for timed, untimed, instrumental, and empty lyrics",
    (styleId) => {
      const ctx = fakeContext();
      // Active timed lyric frame
      expect(
        renderStylizedScene(styleId, {
          ctx,
          width: 640,
          height: 360,
          dpr: 2,
          timeMs: 1200,
          now: 1200,
          lines: PREVIEW_SAMPLE_LINES,
          timed: true,
          color: "#ffffff",
          useCustomColor: false,
        }),
      ).toBe(true);

      // Custom color active frame
      expect(
        renderStylizedScene(styleId, {
          ctx,
          width: 320,
          height: 240,
          dpr: 1,
          timeMs: 3600,
          now: 3600,
          lines: PREVIEW_SAMPLE_LINES,
          timed: true,
          color: "#00ffaa",
          useCustomColor: true,
        }),
      ).toBe(true);

      // Instrumental break
      expect(
        renderStylizedScene(styleId, {
          ctx,
          width: 480,
          height: 300,
          dpr: 1,
          timeMs: 1000,
          now: 1000,
          lines: [INSTRUMENTAL_LINE],
          timed: true,
          color: "#ffffff",
          useCustomColor: false,
        }),
      ).toBe(true);

      // Untimed lyrics
      expect(
        renderStylizedScene(styleId, {
          ctx,
          width: 480,
          height: 300,
          dpr: 1,
          timeMs: 2500,
          now: 2500,
          lines: PREVIEW_SAMPLE_LINES,
          timed: false,
          color: "#ffffff",
          useCustomColor: false,
        }),
      ).toBe(true);

      // Empty lyrics returns false safely
      expect(
        renderStylizedScene(styleId, {
          ctx,
          width: 480,
          height: 300,
          dpr: 1,
          timeMs: 0,
          now: 0,
          lines: [],
          timed: true,
          color: "#ffffff",
          useCustomColor: false,
        }),
      ).toBe(false);
    },
  );
});

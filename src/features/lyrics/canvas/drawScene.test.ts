// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { drawScene, type SceneFrame } from "./drawScene";
import { EdgeFog } from "./edgeFog";
import { LineBitmaps } from "./lineBitmaps";
import { LiveLayer } from "./liveLayer";
import { ScrollMotion } from "./scrollMotion";
import type { LyricsScene } from "./lyricsScene";
import type { LineLayout } from "./types";

function fakeContext(): CanvasRenderingContext2D {
  const gradient = { addColorStop: vi.fn() };
  return {
    setTransform: vi.fn(),
    clearRect: vi.fn(),
    drawImage: vi.fn(),
    fillText: vi.fn(),
    fillRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    translate: vi.fn(),
    scale: vi.fn(),
    createLinearGradient: vi.fn(() => gradient),
    imageSmoothingEnabled: true,
    font: "",
    direction: "ltr",
    textAlign: "left",
    textBaseline: "alphabetic",
    fillStyle: "",
    shadowColor: "",
    shadowBlur: 0,
    globalCompositeOperation: "source-over",
  } as unknown as CanvasRenderingContext2D;
}

function makeLayout(index: number, top: number, startMs: number): LineLayout {
  const token = {
    text: `Line ${index}`,
    startMs,
    durationMs: 2000,
    background: false,
    space: false,
  };
  return {
    line: {
      startMs,
      durationMs: 2000,
      endMs: startMs + 2000,
      nextStartMs: startMs + 3000,
      align: "start",
      rtl: false,
      instrumental: false,
      tokens: [token],
      subtitle: null,
    },
    top,
    height: 48,
    tokens: [{ token, x: 24, baseline: 36, width: 120 }],
    subtitle: [],
  };
}

describe("drawScene", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("paints active and inactive lines atomically on the primary canvas without LiveLayer handoff", () => {
    const primaryCtx = fakeContext();
    const bitmapCtx = fakeContext();
    const liveCtx = fakeContext();
    const liveCanvas = document.createElement("canvas");

    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      function (this: HTMLCanvasElement) {
        return this === liveCanvas ? liveCtx : bitmapCtx;
      },
    );

    const live = new LiveLayer(liveCanvas);
    const liveDrawSpy = vi.spyOn(live, "draw");
    const liveHideSpy = vi.spyOn(live, "hide");

    const scene = {
      width: 600,
      height: 500,
      timed: true,
      version: 1,
      lyricsMotion: "smooth",
      typography: {
        family: "Inter, sans-serif",
        size: 32,
        weight: 700,
        lineHeight: 42,
        paddingX: 0,
        paddingY: 8,
        color: "#ffffff",
      },
      frame: { left: 24, width: 552, top: 32 },
      layouts: [
        makeLayout(0, 40, 0),
        makeLayout(1, 140, 3000),
        makeLayout(2, 240, 6000),
      ],
    } as unknown as LyricsScene;

    const motion = new ScrollMotion();
    const fog = new EdgeFog();
    fog.enabled = false;
    const bitmaps = new LineBitmaps();

    const frame: SceneFrame = {
      ctx: primaryCtx,
      scene,
      motion,
      fog,
      bitmaps,
      dpr: 1,
      now: 4000,
      timeMs: 3500, // line 1 is actively sweeping
    };

    const result = drawScene(frame, "", live);
    expect(result.animating).toBe(true);
    // All 3 visible lines (2 static + 1 active) must be drawn onto the primary canvas
    expect(primaryCtx.drawImage).toHaveBeenCalledTimes(3);
    expect(liveDrawSpy).not.toHaveBeenCalled();
    expect(liveHideSpy).toHaveBeenCalledTimes(1);
    expect(liveCanvas.style.visibility).toBe("hidden");
  });
});

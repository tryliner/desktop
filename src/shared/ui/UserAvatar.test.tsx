import React, { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import { drawDownscaledCover, UserAvatar } from "./UserAvatar";

// @ts-expect-error - act support flag in vitest browserless DOM environment
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

function makeMockContext() {
  return {
    imageSmoothingEnabled: false,
    imageSmoothingQuality: "low" as ImageSmoothingQuality,
    clearRect: vi.fn(),
    drawImage: vi.fn(),
  };
}

describe("drawDownscaledCover", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("skips canvas downscale when source is at most 2x targetSize", () => {
    const img = { naturalWidth: 64, naturalHeight: 64 } as HTMLImageElement;
    const canvas = document.createElement("canvas");
    expect(drawDownscaledCover(img, canvas, 32)).toBe(false);
    expect(drawDownscaledCover(img, canvas, 40)).toBe(false);
  });

  it("step-down halves large non-square images using a centered square crop", () => {
    const contexts: ReturnType<typeof makeMockContext>[] = [];
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => {
        const ctx = makeMockContext();
        contexts.push(ctx);
        return ctx as unknown as CanvasRenderingContext2D;
      },
    );

    const img = { naturalWidth: 800, naturalHeight: 400 } as HTMLImageElement;
    const dest = document.createElement("canvas");

    expect(drawDownscaledCover(img, dest, 16)).toBe(true);
    expect(dest.width).toBe(16);
    expect(dest.height).toBe(16);

    // 400 -> 200 -> 100 -> 50 -> 25 -> 16
    const drawSizes = contexts.flatMap((ctx) =>
      ctx.drawImage.mock.calls.map((call) => call[8] as number),
    );
    expect(drawSizes).toEqual([200, 100, 50, 25, 16]);

    // First draw crops the center 400x400 square from 800x400: sx=200, sy=0
    expect(contexts[0]?.drawImage).toHaveBeenCalledWith(
      img,
      200,
      0,
      400,
      400,
      0,
      0,
      200,
      200,
    );
  });
});

describe("UserAvatar", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
  });

  it("renders a downscaled canvas once a large raster avatar loads", () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
      () => makeMockContext() as unknown as CanvasRenderingContext2D,
    );

    act(() => {
      root.render(
        <UserAvatar
          size={16}
          user={{ displayName: "Alice", avatarUrl: "https://cdn/avatar.png" }}
        />,
      );
    });

    const img = container.querySelector("img")!;
    const canvas = container.querySelector("canvas")!;
    expect(img).not.toBeNull();
    expect(canvas).not.toBeNull();

    Object.defineProperty(img, "naturalWidth", { value: 512 });
    Object.defineProperty(img, "naturalHeight", { value: 512 });

    act(() => {
      img.dispatchEvent(new Event("load"));
    });

    expect(canvas.className).toContain("opacity-100");
    expect(img.className).toContain("opacity-0");
  });

  it("skips canvas downscaling for animated gifs", () => {
    act(() => {
      root.render(
        <UserAvatar
          size={16}
          user={{ displayName: "Alice", avatarUrl: "https://cdn/avatar.gif" }}
        />,
      );
    });

    expect(container.querySelector("img")).not.toBeNull();
    expect(container.querySelector("canvas")).toBeNull();
  });
});

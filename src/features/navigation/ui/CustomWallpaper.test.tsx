import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyWindowVisibility } from "@/shared/utils/windowVisibility";
import { useMainMenuAppearanceStore as appearance } from "@/features/settings/store/customizationStore";
import { useWallpaperStore } from "@/features/settings/store/wallpaperStore";
import { CustomWallpaper, WallpaperPlaylistBackdrop } from "./CustomWallpaper";

describe("Wallpaper visibility and framing", () => {
  let host: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    vi.spyOn(document, "hidden", "get").mockReturnValue(false);
    appearance.getState().resetFraming();
    applyWindowVisibility(true);
    host = document.createElement("div");
    root = createRoot(host);
  });
  afterEach(() => {
    act(() => root.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    applyWindowVisibility(true);
  });

  it("pauses hidden video and resumes the same element at its saved time", () => {
    const play = vi
      .spyOn(HTMLMediaElement.prototype, "play")
      .mockResolvedValue();
    const pause = vi
      .spyOn(HTMLMediaElement.prototype, "pause")
      .mockImplementation(() => {});
    act(() =>
      root.render(
        <CustomWallpaper
          type="video"
          src="wallpaper.mp4"
          animatedImage={false}
        />,
      ),
    );
    const video = host.querySelector("video")!;
    video.currentTime = 7;
    act(() => applyWindowVisibility(false));
    expect(pause).toHaveBeenCalledOnce();
    act(() => applyWindowVisibility(true));
    expect(play).toHaveBeenCalledTimes(2);
    expect(host.querySelector("video")).toBe(video);
    expect(video.currentTime).toBe(7);
  });

  it("suspends GIF rendering and retains the crop on restore", () => {
    appearance.getState().setFraming("focusX", 10);
    appearance.getState().setFraming("focusY", 80);
    appearance.getState().setFraming("zoom", 140);
    act(() =>
      root.render(
        <CustomWallpaper type="image" src="wallpaper.gif" animatedImage />,
      ),
    );
    act(() => applyWindowVisibility(false));
    expect(host.querySelector("img")).toBeNull();
    act(() => applyWindowVisibility(true));
    const style = host.querySelector("img")!.style;
    expect(style.objectPosition).toBe("10% 80%");
    expect(style.transformOrigin).toBe("10% 80%");
    expect(style.transform).toBe("scale(1.4)");
  });

  it("cycles background playlist slides on the configured interval and applies per-slide crop", () => {
    vi.useFakeTimers();
    try {
      appearance.getState().setPlaylistIntervalSec(4);
      appearance.getState().setPlaylistShuffle(false);
      useWallpaperStore.setState({
        activeSlideIndex: 0,
        playlist: [
          {
            id: "s1",
            url: "slide-1.png",
            name: "slide-1.png",
            type: "image",
            animatedImage: false,
            framing: { focusX: 20, focusY: 30, zoom: 120 },
          },
          {
            id: "s2",
            url: "slide-2.png",
            name: "slide-2.png",
            type: "image",
            animatedImage: false,
            framing: { focusX: 80, focusY: 70, zoom: 150 },
          },
        ],
      });

      act(() => root.render(<WallpaperPlaylistBackdrop />));
      expect(host.querySelector("img")?.getAttribute("src")).toBe(
        "slide-1.png",
      );
      expect(host.querySelector("img")?.style.objectPosition).toBe("20% 30%");

      act(() => {
        vi.advanceTimersByTime(4000);
      });
      expect(useWallpaperStore.getState().activeSlideIndex).toBe(1);
      const imgs = host.querySelectorAll("img");
      const activeImg = imgs[imgs.length - 1];
      expect(activeImg?.getAttribute("src")).toBe("slide-2.png");
      expect(activeImg?.style.objectPosition).toBe("80% 70%");
      expect(activeImg?.style.transform).toBe("scale(1.5)");
    } finally {
      useWallpaperStore.setState({ playlist: [], activeSlideIndex: 0 });
      vi.useRealTimers();
    }
  });
});

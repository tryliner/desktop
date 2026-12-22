import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyWindowVisibility } from "@/shared/utils/windowVisibility";
import { useMainMenuAppearanceStore as appearance } from "@/features/settings/store/customizationStore";
import { CustomWallpaper } from "./CustomWallpaper";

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
});

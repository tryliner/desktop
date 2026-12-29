import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_WALLPAPER_PLAYLIST_ITEMS,
  classifyWallpaperFile,
  pickNextSlideIndex,
  useWallpaperStore,
} from "./wallpaperStore";
import { useMainMenuAppearanceStore } from "./customizationStore";

const storageMocks = vi.hoisted(() => ({
  saveWallpaper: vi.fn().mockResolvedValue(undefined),
  loadWallpaper: vi.fn().mockResolvedValue(null),
  deleteWallpaper: vi.fn().mockResolvedValue(undefined),
  saveWallpaperPlaylist: vi.fn().mockResolvedValue(undefined),
  loadWallpaperPlaylist: vi.fn().mockResolvedValue([]),
  deleteWallpaperPlaylist: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./wallpaperStorage", () => storageMocks);

function makeFile(name: string, type: string, size = 1024): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe("wallpaperStore helpers and playlist", () => {
  let urlCounter = 0;

  beforeEach(async () => {
    urlCounter = 0;
    vi.spyOn(URL, "createObjectURL").mockImplementation(
      () => `blob:wallpaper-${++urlCounter}`,
    );
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    vi.clearAllMocks();
    useMainMenuAppearanceStore.getState().resetFraming();
    await useWallpaperStore.getState().clear();
    await useWallpaperStore.getState().clearPlaylist();
  });

  it("classifies images, animated GIFs, and MP4/WebM/MOV videos accurately", () => {
    expect(
      classifyWallpaperFile({ name: "bg.png", type: "image/png" }),
    ).toEqual({
      type: "image",
      animatedImage: false,
    });
    expect(
      classifyWallpaperFile({ name: "photo.webp", type: "image/webp" }),
    ).toEqual({
      type: "image",
      animatedImage: false,
    });
    expect(
      classifyWallpaperFile({ name: "loop.gif", type: "image/gif" }),
    ).toEqual({
      type: "image",
      animatedImage: true,
    });
    expect(
      classifyWallpaperFile({ name: "clip.mp4", type: "video/mp4" }),
    ).toEqual({
      type: "video",
      animatedImage: false,
    });
    expect(
      classifyWallpaperFile({ name: "clip.webm", type: "video/webm" }),
    ).toEqual({
      type: "video",
      animatedImage: false,
    });
    expect(
      classifyWallpaperFile({ name: "clip.mov", type: "video/quicktime" }),
    ).toEqual({
      type: "video",
      animatedImage: false,
    });
    expect(
      classifyWallpaperFile({ name: "notes.txt", type: "text/plain" }),
    ).toBeNull();
  });

  it("saves single video/GIF wallpaper together with crop framing", async () => {
    const file = makeFile("neon.webm", "video/webm");
    const ok = await useWallpaperStore.getState().setFile(file, {
      focusX: 25,
      focusY: 75,
      zoom: 150,
    });
    expect(ok).toBe(true);
    expect(useWallpaperStore.getState().type).toBe("video");
    expect(useWallpaperStore.getState().name).toBe("neon.webm");
    expect(useMainMenuAppearanceStore.getState()).toMatchObject({
      focusX: 25,
      focusY: 75,
      zoom: 150,
    });
  });

  it("adds up to 15 PNG images to the background playlist and supports crop, reorder, and removal", async () => {
    const files = Array.from({ length: 18 }, (_, i) =>
      makeFile(`slide-${i + 1}.png`, "image/png"),
    );
    const result = await useWallpaperStore.getState().addPlaylistFiles(files);
    expect(result).toEqual({ added: MAX_WALLPAPER_PLAYLIST_ITEMS, skipped: 3 });
    expect(useWallpaperStore.getState().playlist).toHaveLength(
      MAX_WALLPAPER_PLAYLIST_ITEMS,
    );

    const first = useWallpaperStore.getState().playlist[0];
    await useWallpaperStore.getState().updatePlaylistSlideFraming(first.id, {
      focusX: 18,
      focusY: 82,
      zoom: 160,
    });
    expect(useWallpaperStore.getState().playlist[0].framing).toEqual({
      focusX: 18,
      focusY: 82,
      zoom: 160,
    });

    await useWallpaperStore.getState().reorderPlaylistSlide(0, 2);
    expect(useWallpaperStore.getState().playlist[2].id).toBe(first.id);

    await useWallpaperStore.getState().removePlaylistSlide(first.id);
    expect(useWallpaperStore.getState().playlist).toHaveLength(
      MAX_WALLPAPER_PLAYLIST_ITEMS - 1,
    );
  });

  it("picks next slide sequentially and never repeats the same slide in shuffle mode", () => {
    expect(pickNextSlideIndex(0, 4, false)).toBe(1);
    expect(pickNextSlideIndex(3, 4, false)).toBe(0);
    for (let current = 0; current < 5; current++) {
      for (const r of [0, 0.25, 0.5, 0.75, 0.99]) {
        const next = pickNextSlideIndex(current, 5, true, () => r);
        expect(next).not.toBe(current);
        expect(next).toBeGreaterThanOrEqual(0);
        expect(next).toBeLessThan(5);
      }
    }
  });
});

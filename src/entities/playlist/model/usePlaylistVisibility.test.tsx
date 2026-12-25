// @vitest-environment jsdom
import React from "react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRoot, Root } from "react-dom/client";
import { act } from "react";
import { usePlaylistVisibility } from "./usePlaylistVisibility";
import { applyPlaylistVisibility } from "@/entities/playlist/api/playlistQueries";
import { refreshLibrary } from "@/shared/cache/libraryCache";
import { api, ApiError } from "@/shared/api";
import { showToast } from "@/shared/ui";

import { useShareStore } from "@/shared/share/shareStore";

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

vi.mock("@/shared/api", () => {
  class ApiError extends Error {
    constructor(
      public readonly status: number,
      message: string,
      public readonly code?: string,
      public readonly requestId?: string,
    ) {
      super(message);
    }
  }
  return { ApiError, api: { setPlaylistVisibility: vi.fn() } };
});

vi.mock("@/entities/playlist/api/playlistQueries", () => ({
  applyPlaylistVisibility: vi.fn(),
}));

vi.mock("@/shared/cache/libraryCache", () => ({
  LIBRARY_QUERY_ROOT: "library",
  onLibraryChanged: vi.fn(),
  refreshLibrary: vi.fn(),
}));

vi.mock("@/shared/ui", () => ({ showToast: vi.fn() }));

vi.mock("@/languages", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const ID = "7a1f0e7e-3b7c-4c55-9a43-1f1c4ab8e0de";

describe("usePlaylistVisibility", () => {
  let container: HTMLDivElement;
  let root: Root;
  let hook: ReturnType<typeof usePlaylistVisibility>;
  const writeText = vi.fn().mockResolvedValue(undefined);

  function Probe() {
    hook = usePlaylistVisibility();
    return null;
  }

  beforeEach(() => {
    vi.clearAllMocks();
    useShareStore.setState({ open: false, item: null });
    Object.assign(navigator, { clipboard: { writeText } });
    container = document.createElement("div");
    root = createRoot(container);
    act(() => root.render(<Probe />));
  });

  afterEach(() => {
    act(() => root.unmount());
  });

  it.each([
    [true, false],
    [false, true],
    [undefined, true],
  ])(
    "opens the share window without copying, public %s",
    (isPublic, isPrivate) => {
      hook.sharePlaylist(ID, isPublic, "Mine");
      expect(writeText).not.toHaveBeenCalled();
      expect(showToast).not.toHaveBeenCalled();
      expect(useShareStore.getState()).toMatchObject({
        open: true,
        isPrivate,
        item: { kind: "playlist", itemId: ID, title: "Mine" },
      });
    },
  );

  it("shows the change at once and keeps what the server answers", async () => {
    (api.setPlaylistVisibility as any).mockResolvedValue({ isPublic: true });
    let done: boolean | undefined;
    await act(async () => {
      done = await hook.changeVisibility(ID, true);
    });
    expect(done).toBe(true);
    expect((applyPlaylistVisibility as any).mock.calls).toEqual([
      [ID, true],
      [ID, true],
    ]);
    expect(refreshLibrary).toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith("playlist.made_public", "checkmark");
  });

  it("puts the visibility back and says so when the server refuses", async () => {
    (api.setPlaylistVisibility as any).mockRejectedValue(
      new ApiError(404, "Playlist was not found.", "PLAYLIST_NOT_FOUND", "r1"),
    );
    let done: boolean | undefined;
    await act(async () => {
      done = await hook.changeVisibility(ID, false);
    });
    expect(done).toBe(false);
    expect((applyPlaylistVisibility as any).mock.calls).toEqual([
      [ID, false],
      [ID, true],
    ]);
    expect(refreshLibrary).not.toHaveBeenCalled();
    expect(showToast).toHaveBeenCalledWith(
      "playlist.visibility_failed",
      "error",
    );
  });
});

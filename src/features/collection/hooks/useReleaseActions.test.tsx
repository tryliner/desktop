import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  fetchCollection: vi.fn(),
  clearQueue: vi.fn(),
  playTrack: vi.fn(),
  addToQueue: vi.fn(),
  showToast: vi.fn(),
  openShare: vi.fn(),
  openAddAlbumToPlaylist: vi.fn(),
  openAddToLibrary: vi.fn(),
  openRemoveFromLibrary: vi.fn(),
  savedAlbums: [] as Array<{ id: string }>,
}));

vi.mock("@/shared/hooks/useStableNavigate", () => ({
  useStableNavigate: () => mocks.navigate,
}));
vi.mock("./useCollection", () => ({ fetchCollection: mocks.fetchCollection }));
vi.mock("@/features/player", () => ({
  playerEngine: {
    clearQueue: mocks.clearQueue,
    playTrack: mocks.playTrack,
    addToQueue: mocks.addToQueue,
  },
}));
vi.mock("@/shared/ui", () => ({ showToast: mocks.showToast }));
vi.mock("@/features/share", () => ({ openShare: mocks.openShare }));
vi.mock("@/languages", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/features/library", () => ({
  useExternalItems: () => ({ data: mocks.savedAlbums }),
  useModalStore: {
    getState: () => ({
      openAddAlbumToPlaylist: mocks.openAddAlbumToPlaylist,
      openAddToLibrary: mocks.openAddToLibrary,
      openRemoveFromLibrary: mocks.openRemoveFromLibrary,
    }),
  },
}));

import {
  useReleaseActions,
  type ReleaseActionTarget,
} from "./useReleaseActions";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const baseTarget: ReleaseActionTarget = {
  id: "MPREb_123",
  title: "Midnight Album",
  coverUrl: "https://example.test/cover.jpg",
  artists: "Luna",
  year: "2026",
  totalTracks: 2,
};

describe("useReleaseActions", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    mocks.savedAlbums = [];
    vi.clearAllMocks();
  });

  afterEach(() => {
    act(() => root.unmount());
    document.body.removeChild(container);
  });

  function mount(target: ReleaseActionTarget = baseTarget) {
    let current!: ReturnType<typeof useReleaseActions>;
    function Harness() {
      current = useReleaseActions(target);
      return null;
    }
    act(() => root.render(<Harness />));
    return () => current;
  }

  it("opens, plays, queues, and shares a release", async () => {
    const tracks = [
      { id: "t1", title: "One" },
      { id: "t2", title: "Two" },
    ];
    mocks.fetchCollection.mockResolvedValue({
      title: "Midnight Album",
      coverUrl: "https://example.test/full.jpg",
      tracks,
    });
    const get = mount();

    act(() => get().openRelease());
    expect(mocks.navigate).toHaveBeenCalledWith(
      "/collection?type=album&id=MPREb_123",
      {
        collectionPreview: {
          coverUrl: baseTarget.coverUrl,
          title: baseTarget.title,
          subtitle: "Luna",
        },
      },
    );

    await act(async () => get().playRelease());
    expect(mocks.clearQueue).toHaveBeenCalledTimes(1);
    expect(mocks.playTrack).toHaveBeenCalledWith(
      tracks[0],
      tracks,
      "album:MPREb_123",
      "https://example.test/full.jpg",
    );

    await act(async () => get().queueRelease());
    expect(mocks.addToQueue).toHaveBeenCalledTimes(2);
    expect(mocks.showToast).toHaveBeenCalledWith(
      "collection.added_to_queue",
      "checkmark",
      { description: "Midnight Album (2)" },
    );

    act(() => get().shareRelease());
    expect(mocks.openShare).toHaveBeenCalledWith({
      kind: "album",
      itemId: "MPREb_123",
      title: "Midnight Album",
      subtitle: "Luna",
      artworkUrl: baseTarget.coverUrl,
    });
  });

  it("adds album to playlist with deduplicated tracks and toggles library state", async () => {
    mocks.fetchCollection.mockResolvedValue({
      title: "Fetched Title",
      coverUrl: "",
      artists: [{ id: "a1", name: "Fetched Artist" }],
      tracks: [{ id: "t1" }, { id: "t1" }, { id: "t2" }],
    });
    const get = mount({ ...baseTarget, artists: undefined });

    await act(async () => get().addReleaseToPlaylist());
    expect(mocks.openAddAlbumToPlaylist).toHaveBeenCalledWith({
      id: "MPREb_123",
      title: "Midnight Album",
      artists: "Fetched Artist",
      coverUrl: baseTarget.coverUrl,
      trackIds: ["t1", "t2"],
    });

    act(() => get().toggleSaveToLibrary());
    expect(mocks.openAddToLibrary).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "MPREb_123",
        type: "album",
        totalTracks: 2,
      }),
    );

    mocks.savedAlbums = [{ id: "MPREb_123" }];
    const getSaved = mount();
    expect(
      getSaved().menuItems.find((item) => item.id === "toggle-library")?.label,
    ).toBe("common.remove_from_library");
    act(() => getSaved().toggleSaveToLibrary());
    expect(mocks.openRemoveFromLibrary).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "MPREb_123",
        type: "album",
        isOwned: false,
      }),
    );
  });

  it("shows an error toast when a release has no tracks or fails to load", async () => {
    mocks.fetchCollection.mockResolvedValueOnce({ coverUrl: "", tracks: [] });
    const get = mount();
    await act(async () => get().playRelease());
    expect(mocks.showToast).toHaveBeenCalledWith(
      "collection.not_found",
      "error",
    );

    mocks.fetchCollection.mockRejectedValueOnce(new Error("boom"));
    await act(async () => get().queueRelease());
    expect(mocks.showToast).toHaveBeenCalledTimes(2);
  });
});

import { expect, it, vi } from "vitest";
import { create } from "zustand";
import type { ActiveImportState } from "./importStore";
import { watchPendingTrackAfterImport } from "./importPendingTrack";

const mocks = vi.hoisted(() => ({
  add: vi.fn(),
  toast: vi.fn(),
  notify: vi.fn(),
}));
vi.mock("@/shared/api", () => ({ api: { addPlaylistTrack: mocks.add } }));
vi.mock("@/shared/ui", () => ({ showToast: mocks.toast }));
vi.mock("../hooks/usePlaylists", () => ({
  notifyLibraryChanged: mocks.notify,
}));
vi.mock("@/languages", () => ({
  createTranslatorSync: () => (key: string) => key,
  getStoredLocale: () => "en",
}));

it.each([
  [1, "common.track_already_in_playlist"],
  [0, "common.failed_add_playlist"],
] as const)(
  "handles a pending track with duplicates=%i",
  async (duplicates, message) => {
    vi.clearAllMocks();
    mocks.add.mockResolvedValue({
      added: 0,
      duplicates,
      rejected: 1 - duplicates,
    });
    const store = create<ActiveImportState>(() => ({
      job: null,
      isPolling: false,
      error: null,
      approvedTracks: null,
      reviewItems: null,
      startImport: vi.fn(),
      cancelPolling: vi.fn(),
      reset: vi.fn(),
      pendingTrack: { id: "track", title: "Song", artists: "", coverUrl: "" },
    }));
    watchPendingTrackAfterImport(store);
    store.setState({
      job: {
        id: "job",
        source: "spotify",
        sourceUrl: "url",
        status: "completed",
        requiresDecision: false,
        playlistId: "playlist",
        createdAt: new Date(),
      },
    });
    await vi.waitFor(() => expect(mocks.toast).toHaveBeenCalledTimes(1));
    expect(mocks.toast.mock.calls[0][0]).toBe(message);
    expect(mocks.notify).not.toHaveBeenCalled();
    expect(store.getState().pendingTrack).toBeNull();
  },
);

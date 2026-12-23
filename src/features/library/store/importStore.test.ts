import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ImportReview, Track } from "@/shared/contracts";

const mocks = vi.hoisted(() => ({
  runClientImport: vi.fn(),
  detectImportSource: vi.fn(() => "spotify" as const),
}));

vi.mock("../services/import", () => ({
  detectImportSource: mocks.detectImportSource,
}));

vi.mock("../services/import/manager/clientImportManager", () => ({
  runClientImport: mocks.runClientImport,
}));

import { api } from "@/shared/api";
import { useImportStore } from "./importStore";
import { useModalStore } from "./modalStore";

const matchedTrack: Track = {
  id: "4NRXx6U8ABQ",
  title: "Blinding Lights",
  artists: [{ id: "uc_1", name: "The Weeknd" }],
  durationMs: 200_000,
};

const unmatchedItems: ImportReview[] = [
  {
    id: "rev_1",
    sourceTrack: {
      sourceId: "sp_1",
      title: "Unlisted Demo",
      artists: ["Indie Artist"],
      durationMs: 145_000,
    },
    reason: "no_catalog_candidates",
    status: "pending",
    position: 1,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
  {
    id: "rev_2",
    sourceTrack: {
      sourceId: "sp_2",
      title: "Rare Bonus Track",
      artists: ["Another Artist"],
      durationMs: 210_000,
    },
    reason: "catalog_lookup_failed",
    status: "pending",
    position: 2,
    createdAt: "2026-01-01T00:00:00.000Z",
  },
];

async function flushImportWork(): Promise<void> {
  await Promise.resolve();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

beforeEach(() => {
  useImportStore.getState().reset();
  useModalStore.setState({
    importReviewOpen: false,
    importReviewJobId: null,
    importReviewPrefetched: null,
    importReviewApprovedTracks: null,
  });
});

afterEach(() => {
  vi.clearAllMocks();
});

describe("useImportStore unmatched review items", () => {
  it("preserves and opens review modal with all unmatched tracks when every pending item has no proposedTrack", async () => {
    mocks.runClientImport.mockResolvedValue({
      source: "spotify",
      title: "My Spotify List",
      approvedTracks: [matchedTrack],
      reviewItems: unmatchedItems,
      result: { total: 3, imported: 1, skipped: 2 },
    });

    const job = await useImportStore
      .getState()
      .startImport("https://open.spotify.com/playlist/abc");
    await flushImportWork();

    const importState = useImportStore.getState();
    const modalState = useModalStore.getState();
    const storedReview = await api.getPlaylistImportReview(job.id);

    expect(importState.job?.status).toBe("awaiting_decision");
    expect(importState.reviewItems).toEqual(unmatchedItems);
    expect(importState.approvedTracks).toEqual([matchedTrack]);
    expect(storedReview.items).toEqual(unmatchedItems);
    expect(modalState.importReviewOpen).toBe(true);
    expect(modalState.importReviewJobId).toBe(job.id);
    expect(modalState.importReviewPrefetched).toEqual(unmatchedItems);
    expect(modalState.importReviewApprovedTracks).toEqual([matchedTrack]);
  });

  it("fails with NO_MATCHES when neither auto-matched tracks nor candidate proposals exist", async () => {
    mocks.runClientImport.mockResolvedValue({
      source: "spotify",
      title: "All Missing",
      approvedTracks: [],
      reviewItems: unmatchedItems,
      result: { total: 2, imported: 0, skipped: 2 },
    });

    await useImportStore
      .getState()
      .startImport("https://open.spotify.com/playlist/none");
    await flushImportWork();

    expect(useImportStore.getState().job?.status).toBe("failed");
    expect(useImportStore.getState().job?.error?.code).toBe("NO_MATCHES");
    expect(useModalStore.getState().importReviewOpen).toBe(false);
  });
});

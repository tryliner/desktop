import { describe, expect, it } from "vitest";
import type { ImportReview, Track } from "@/shared/contracts";
import {
  buildMissingTrackSearchQuery,
  filterReviewItems,
  formatMissingTrackLabel,
  formatMissingTracksText,
  partitionReviewItems,
} from "./importMissingTracks";

const sampleProposedTrack: Track = {
  id: "yt_123",
  title: "Blinding Lights (Live)",
  artists: [{ id: "uc_1", name: "The Weeknd" }],
  durationMs: 210_000,
};

function makeReviewItem(
  overrides: Partial<ImportReview> & {
    id: string;
    title?: string;
    artists?: string[];
  },
): ImportReview {
  const {
    id,
    title = "Track Title",
    artists = ["Artist Name"],
    ...rest
  } = overrides;
  return {
    id,
    sourceTrack: {
      sourceId: `src_${id}`,
      title,
      artists,
      durationMs: 180_000,
    },
    reason: rest.proposedTrack
      ? "low_confidence_match"
      : "no_catalog_candidates",
    status: "pending",
    position: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    ...rest,
  };
}

describe("partitionReviewItems", () => {
  it("separates candidate items from missing items while preserving order", () => {
    const items: ImportReview[] = [
      makeReviewItem({ id: "1", title: "Missing First" }),
      makeReviewItem({
        id: "2",
        title: "Candidate One",
        proposedTrack: sampleProposedTrack,
      }),
      makeReviewItem({ id: "3", title: "Missing Second" }),
      makeReviewItem({
        id: "4",
        title: "Candidate Two",
        proposedTrack: { ...sampleProposedTrack, id: "yt_456" },
      }),
    ];

    const result = partitionReviewItems(items);

    expect(result.needsReview.map((item) => item.id)).toEqual(["2", "4"]);
    expect(result.missing.map((item) => item.id)).toEqual(["1", "3"]);
  });

  it("handles empty lists and all-unmatched lists", () => {
    expect(partitionReviewItems([])).toEqual({ needsReview: [], missing: [] });

    const allMissing = [
      makeReviewItem({ id: "a", title: "Rare B-Side" }),
      makeReviewItem({
        id: "b",
        title: "Lookup Error Song",
        reason: "catalog_lookup_failed",
      }),
    ];
    const result = partitionReviewItems(allMissing);
    expect(result.needsReview).toEqual([]);
    expect(result.missing.map((item) => item.id)).toEqual(["a", "b"]);
  });
});

describe("filterReviewItems", () => {
  const items = [
    makeReviewItem({ id: "m1", title: "Not Found" }),
    makeReviewItem({
      id: "c1",
      title: "Needs Review",
      proposedTrack: sampleProposedTrack,
    }),
  ];

  it("filters by all, needs_review, and missing", () => {
    expect(filterReviewItems(items, "all").map((item) => item.id)).toEqual([
      "m1",
      "c1",
    ]);
    expect(
      filterReviewItems(items, "needs_review").map((item) => item.id),
    ).toEqual(["c1"]);
    expect(filterReviewItems(items, "missing").map((item) => item.id)).toEqual([
      "m1",
    ]);
  });
});

describe("formatMissingTrackLabel and formatMissingTracksText", () => {
  it("formats missing tracks as Artist — Title one per line and excludes candidates", () => {
    const items = [
      makeReviewItem({
        id: "1",
        title: "Some Obscure Demo",
        artists: ["Nobody Known"],
      }),
      makeReviewItem({
        id: "2",
        title: "Matched Candidate",
        artists: ["The Weeknd"],
        proposedTrack: sampleProposedTrack,
      }),
      makeReviewItem({
        id: "3",
        title: "Get Lucky",
        artists: ["Daft Punk", "Pharrell Williams"],
      }),
    ];

    expect(formatMissingTracksText(items)).toBe(
      "Nobody Known — Some Obscure Demo\nDaft Punk, Pharrell Williams — Get Lucky",
    );
  });

  it("handles missing artists, missing title, and messy whitespace cleanly", () => {
    const titleOnly = makeReviewItem({
      id: "1",
      title: "  Untitled\n  Demo  ",
      artists: [],
    });
    const artistOnly = makeReviewItem({
      id: "2",
      title: "   ",
      artists: ["  Solo   Artist  "],
    });
    const emptyBoth = makeReviewItem({ id: "3", title: " ", artists: [" "] });

    expect(formatMissingTrackLabel(titleOnly)).toBe("Untitled Demo");
    expect(formatMissingTrackLabel(artistOnly)).toBe("Solo Artist");
    expect(formatMissingTrackLabel(emptyBoth)).toBe("");
    expect(formatMissingTracksText([titleOnly, emptyBoth, artistOnly])).toBe(
      "Untitled Demo\nSolo Artist",
    );
  });

  it("returns an empty string when there are no missing tracks", () => {
    const onlyCandidates = [
      makeReviewItem({
        id: "1",
        title: "Candidate",
        proposedTrack: sampleProposedTrack,
      }),
    ];
    expect(formatMissingTracksText(onlyCandidates)).toBe("");
    expect(formatMissingTracksText([])).toBe("");
  });
});

describe("buildMissingTrackSearchQuery", () => {
  it("builds a clean Title Artist search query", () => {
    const item = makeReviewItem({
      id: "1",
      title: "  Blinding   Lights  ",
      artists: ["  The Weeknd "],
    });
    expect(buildMissingTrackSearchQuery(item)).toBe(
      "Blinding Lights The Weeknd",
    );
  });

  it("deduplicates repeated artists case-insensitively and preserves distinct artists", () => {
    const item = makeReviewItem({
      id: "1",
      title: "Get Lucky",
      artists: ["Daft Punk", "daft punk", "Pharrell Williams"],
    });
    expect(buildMissingTrackSearchQuery(item)).toBe(
      "Get Lucky Daft Punk Pharrell Williams",
    );
  });

  it("handles missing title, missing artists, and matching title/artist", () => {
    expect(
      buildMissingTrackSearchQuery(
        makeReviewItem({ id: "1", title: "Solo Track", artists: [] }),
      ),
    ).toBe("Solo Track");
    expect(
      buildMissingTrackSearchQuery(
        makeReviewItem({ id: "2", title: "", artists: ["Unknown Band"] }),
      ),
    ).toBe("Unknown Band");
    expect(
      buildMissingTrackSearchQuery(
        makeReviewItem({ id: "3", title: "Echo", artists: ["echo"] }),
      ),
    ).toBe("Echo");
  });
});

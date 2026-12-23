import type { ImportReview } from "@/shared/contracts";

export type ImportReviewFilter = "all" | "needs_review" | "missing";

export interface PartitionedReviewItems {
  needsReview: ImportReview[];
  missing: ImportReview[];
}

function normalizeSegment(value: string | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

export function partitionReviewItems(
  items: readonly ImportReview[],
): PartitionedReviewItems {
  const needsReview: ImportReview[] = [];
  const missing: ImportReview[] = [];
  for (const item of items) {
    if (item.proposedTrack) {
      needsReview.push(item);
    } else {
      missing.push(item);
    }
  }
  return { needsReview, missing };
}

export function filterReviewItems(
  items: readonly ImportReview[],
  filter: ImportReviewFilter,
): ImportReview[] {
  if (filter === "needs_review") {
    return items.filter((item) => Boolean(item.proposedTrack));
  }
  if (filter === "missing") {
    return items.filter((item) => !item.proposedTrack);
  }
  return [...items];
}

export function formatMissingTrackLabel(item: ImportReview): string {
  const artists = (item.sourceTrack?.artists ?? [])
    .map(normalizeSegment)
    .filter(Boolean)
    .join(", ");
  const title = normalizeSegment(item.sourceTrack?.title);
  if (artists && title) return `${artists} — ${title}`;
  return title || artists;
}

export function formatMissingTracksText(
  items: readonly ImportReview[],
): string {
  return items
    .filter((item) => !item.proposedTrack)
    .map(formatMissingTrackLabel)
    .filter(Boolean)
    .join("\n");
}

export function buildMissingTrackSearchQuery(item: ImportReview): string {
  const title = normalizeSegment(item.sourceTrack?.title);
  const seen = new Set<string>();
  if (title) seen.add(title.toLowerCase());
  const artists: string[] = [];
  for (const rawArtist of item.sourceTrack?.artists ?? []) {
    const artist = normalizeSegment(rawArtist);
    if (!artist) continue;
    const key = artist.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    artists.push(artist);
  }
  return [title, ...artists].filter(Boolean).join(" ");
}

import type { PlaybackHistoryItem } from "@/shared/contracts";

export interface RankedArtist {
  id: string;
  name: string;
  plays: number;
  playedMs: number;
}

export function rankTopArtists(
  history: readonly PlaybackHistoryItem[],
  limit: number,
): RankedArtist[] {
  const ranked = new Map<string, RankedArtist>();
  for (const entry of history) {
    if (entry.skipped) continue;
    for (const { id, name } of entry.track.artists) {
      if (!id || id === "unknown") continue;
      const known = ranked.get(id) ?? { id, name, plays: 0, playedMs: 0 };
      known.plays += 1;
      known.playedMs += entry.playedDurationMs;
      ranked.set(id, known);
    }
  }
  return [...ranked.values()]
    .sort((a, b) => b.plays - a.plays || b.playedMs - a.playedMs)
    .slice(0, limit);
}

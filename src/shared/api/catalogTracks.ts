import type { Track } from "@/shared/contracts";
import { clientCatalog } from "./clientCatalog";

// past this the recommendation plays with what the api sent rather than wait on the catalogs
const CATALOG_WAIT_MS = 5000;

function mergeTrack<T extends Track>(sent: T, fresh: Track): T {
  return {
    ...sent,
    title: fresh.title || sent.title,
    artists: fresh.artists.length > 0 ? fresh.artists : sent.artists,
    durationMs: fresh.durationMs || sent.durationMs,
    ...(fresh.album ? { album: fresh.album } : {}),
    ...(fresh.cover ? { cover: fresh.cover } : {}),
    ...(fresh.explicit !== undefined ? { explicit: fresh.explicit } : {}),
    ...(fresh.isMusicVideo !== undefined
      ? { isMusicVideo: fresh.isMusicVideo }
      : {}),
    ...(fresh.plays !== undefined ? { plays: fresh.plays } : {}),
  };
}

function catalogTracksInTime(ids: string[]): Promise<Map<string, Track>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Map<string, Track>>((resolve) => {
    timer = setTimeout(() => resolve(new Map()), CATALOG_WAIT_MS);
  });
  return Promise.race([
    Promise.resolve()
      .then(() => clientCatalog.getTracks(ids))
      .catch(() => new Map<string, Track>()),
    late,
  ]).finally(() => clearTimeout(timer));
}

/**
 * Recommendations (my wave, liner radio, daily mixes) are trusted for which tracks to play, not
 * for what those tracks are: title, artists, artwork and the rest are read from the catalogs by
 * id, in batches. A track the catalogs do not answer for, or not in time, keeps what the api sent;
 * what only the api knows (`audioVariant`) stays.
 */
export async function withCatalogTracks<T extends Track>(
  items: T[],
): Promise<T[]> {
  if (items.length === 0) return items;
  const found = await catalogTracksInTime(items.map((item) => item.id));
  return items.map((item) => {
    const fresh = found.get(item.id);
    return fresh ? mergeTrack(item, fresh) : item;
  });
}

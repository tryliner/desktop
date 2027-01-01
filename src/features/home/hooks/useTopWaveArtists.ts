import { api } from "@/shared/api";
import { loadArtistAvatar } from "@/shared/artist/artistAvatar";
import { freshFor, useCachedResource } from "@/shared/cache/useCachedResource";
import type { PlaybackHistoryItem } from "@/shared/contracts";
import { rankTopArtists } from "../lib/rankTopArtists";
import type { WaveArtist } from "../ui/wave/WaveArtistAvatar";
import { loadWithRetry, useSessionOwner } from "./sessionAwareLoad";

const HISTORY_PAGES = 3;
const HISTORY_PAGE_SIZE = 100;
const TOP_LIMIT = 7;
const POLICY = { isFresh: freshFor(6 * 60 * 60 * 1000) };

async function loadTopWaveArtists(): Promise<WaveArtist[]> {
  const history: PlaybackHistoryItem[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < HISTORY_PAGES; page++) {
    const response = await loadWithRetry(
      () => api.getHistory(cursor, HISTORY_PAGE_SIZE),
      () => true,
    );
    history.push(...response.items);
    if (!response.nextCursor) break;
    cursor = response.nextCursor;
  }
  return Promise.all(
    rankTopArtists(history, TOP_LIMIT).map(async ({ id, name }) => ({
      id,
      name,
      imageUrl: await loadArtistAvatar(id),
    })),
  );
}

export function useTopWaveArtists(): WaveArtist[] | undefined {
  const owner = useSessionOwner();
  const { data, isLoading } = useCachedResource(
    `home:wave_top_artists:${owner}`,
    loadTopWaveArtists,
    POLICY,
  );
  return data ?? (isLoading ? undefined : []);
}

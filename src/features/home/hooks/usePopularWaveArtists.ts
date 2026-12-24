import { api } from "@/shared/api";
import { freshFor, useCachedResource } from "@/shared/cache/useCachedResource";
import type { WaveArtist } from "../ui/wave/WaveArtistAvatar";

const CHART_SIZE = 60;
const LIMIT = 7;
const POLICY = { isFresh: freshFor(6 * 60 * 60 * 1000) };
const EMPTY: WaveArtist[] = [];

async function loadPopularWaveArtists(): Promise<WaveArtist[]> {
  const chart = await api.getPopularTracks("all", CHART_SIZE);
  const unique = new Map<string, WaveArtist>();
  for (const { track } of chart.items) {
    const [first] = track.artists ?? [];
    if (first?.id && !unique.has(first.id)) {
      unique.set(first.id, { id: first.id, name: first.name });
    }
  }
  return [...unique.values()].slice(0, LIMIT);
}

export function usePopularWaveArtists(): WaveArtist[] {
  const { data } = useCachedResource(
    "home:wave_popular_artists",
    loadPopularWaveArtists,
    POLICY,
  );
  return data ?? EMPTY;
}

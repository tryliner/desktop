import type {
  DailyMixItem,
  DailyMixesResponse,
  Track,
} from "@/shared/contracts";
import { isLocalTrackId } from "@/shared/media/local/localTrackIds";
import {
  filterMixTracks,
  isAllowedMixTrack,
} from "@/shared/utils/mixTrackFilter";
import {
  freshRecommendations,
  spaceArtists,
} from "@/shared/utils/recommendationOrder";

const TARGET = 30;
type RelatedTracks = (
  id: string,
  limit: number,
  signal: AbortSignal,
) => Promise<{ items: Track[] }>;

function seedsFor(tracks: Track[]) {
  const artists = new Set<string>();
  const seeds: Track[] = [];
  const other: Track[] = [];
  for (const track of tracks) {
    if (isLocalTrackId(track.id)) continue;
    const artist = track.artists?.[0]?.id || track.artists?.[0]?.name;
    if (artist && artists.has(artist)) other.push(track);
    else seeds.push(track);
    if (artist) artists.add(artist);
  }
  return [...seeds, ...other].slice(0, 3);
}

async function expandMix(
  mix: DailyMixItem,
  related: RelatedTracks,
  recent: ReadonlySet<string>,
  signal: AbortSignal,
) {
  const original = filterMixTracks(mix.tracks);
  const missing = TARGET - original.length;
  if (missing <= 0)
    return { ...mix, tracks: original, trackCount: original.length };
  const groups: Track[][] = [];
  const seeds = seedsFor(original);
  let fresh: Track[] = [];
  for (const seed of seeds) {
    if (signal.aborted) break;
    try {
      const { items } = await related(seed.id, TARGET, signal);
      groups.push(
        items.filter(
          (track) =>
            track.id && !isLocalTrackId(track.id) && isAllowedMixTrack(track),
        ),
      );
    } catch {
      continue;
    }
    const interleaved: Track[] = [];
    for (let i = 0; groups.some((group) => i < group.length); i++) {
      for (const group of groups) if (group[i]) interleaved.push(group[i]);
    }
    fresh = freshRecommendations(interleaved, original);
    if (groups.length >= 2 && fresh.length >= missing) break;
  }
  const additions = [
    ...fresh.filter((t) => !recent.has(t.id)),
    ...fresh.filter((t) => recent.has(t.id)),
  ];
  const tracks = [
    ...original,
    ...spaceArtists(additions, original).slice(0, missing),
  ];
  return { ...mix, tracks, trackCount: tracks.length };
}

export async function expandDailyMixes(
  response: DailyMixesResponse,
  related: RelatedTracks,
  recent: ReadonlySet<string>,
) {
  const items = [...response.items];
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const index = next++;
      items[index] = await expandMix(
        items[index],
        related,
        recent,
        AbortSignal.timeout(10_000),
      );
    }
  }
  await Promise.all(Array.from({ length: Math.min(4, items.length) }, worker));
  return { ...response, items };
}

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

const TARGET_NUMBERED_MIXES = 6;
const TARGET_MIX_TRACKS = 30;
const EXTRA_MIX_TIMEOUT_MS = 8_000;

export interface SupplementDailyMixesDeps {
  getRadio: (
    id: string,
    limit: number,
    signal: AbortSignal,
  ) => Promise<{ items: Track[] }>;
  searchTracks: (query: string, signal: AbortSignal) => Promise<Track[]>;
  getSeedTracks: () => Promise<Track[]>;
}

function primaryArtistKey(track: Track): string {
  const name = track.artists?.[0]?.name?.trim().toLowerCase() ?? "";
  return name && name !== "unknown" ? name : (track.artists?.[0]?.id ?? "");
}

function primaryArtistName(track: Track): string {
  return track.artists?.[0]?.name?.trim() || "";
}

function clusterArtistsOf(tracks: readonly Track[], limit = 4): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const track of tracks) {
    for (const artist of track.artists ?? []) {
      const name = artist.name?.trim();
      if (
        !name ||
        name.toLowerCase() === "unknown" ||
        seen.has(name.toLowerCase())
      ) {
        continue;
      }
      seen.add(name.toLowerCase());
      names.push(name);
      if (names.length >= limit) return names;
    }
  }
  return names;
}

function nextMixNumber(existing: readonly DailyMixItem[]): number {
  let max = 0;
  for (const mix of existing) {
    const match = mix.title.match(/(\d+)/);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return Math.max(max, existing.length) + 1;
}

async function buildRadioMix(
  seeds: readonly Track[],
  deps: SupplementDailyMixesDeps,
  excludedTrackIds: ReadonlySet<string>,
  recent: ReadonlySet<string>,
  signal: AbortSignal,
): Promise<Track[]> {
  const groups: Track[][] = [];
  for (const seed of seeds.slice(0, 2)) {
    if (signal.aborted) break;
    try {
      const { items } = await deps.getRadio(seed.id, TARGET_MIX_TRACKS, signal);
      groups.push(
        items.filter(
          (track) =>
            Boolean(track.id) &&
            !isLocalTrackId(track.id) &&
            !excludedTrackIds.has(track.id) &&
            isAllowedMixTrack(track),
        ),
      );
    } catch {
      continue;
    }
  }
  const interleaved: Track[] = [];
  for (let i = 0; groups.some((group) => i < group.length); i++) {
    for (const group of groups) {
      if (group[i]) interleaved.push(group[i]);
    }
  }
  const base = seeds.filter(
    (seed) =>
      !isLocalTrackId(seed.id) &&
      !excludedTrackIds.has(seed.id) &&
      isAllowedMixTrack(seed),
  );
  const fresh = freshRecommendations([...base, ...interleaved]);
  const ordered = [
    ...fresh.filter((track) => !recent.has(track.id)),
    ...fresh.filter((track) => recent.has(track.id)),
  ];
  return spaceArtists(ordered).slice(0, TARGET_MIX_TRACKS);
}

interface ThemedMixConfig {
  id: string;
  title: string;
  description: string;
  searchQuery: string;
}

const THEMED_MIXES: readonly ThemedMixConfig[] = [
  {
    id: "mix-chill",
    title: "Chill Mix",
    description: "Mellow grooves and relaxed cuts tuned for unwinding",
    searchQuery: "chill mellow indie lofi songs",
  },
  {
    id: "mix-energy",
    title: "Energy Mix",
    description: "Upbeat tracks and high-energy anthems to keep you moving",
    searchQuery: "upbeat high energy hits songs",
  },
];

async function buildDiscoverWeeklyMix(
  allMixSeeds: readonly Track[],
  deps: SupplementDailyMixesDeps,
  usedTrackIds: ReadonlySet<string>,
  recent: ReadonlySet<string>,
  signal: AbortSignal,
): Promise<DailyMixItem | null> {
  if (allMixSeeds.length === 0 || signal.aborted) return null;
  const discoverSeeds = allMixSeeds.slice(0, 3);
  const batches = await Promise.all(
    discoverSeeds.map((seed) =>
      deps
        .getRadio(seed.id, 25, signal)
        .then((res) => res.items)
        .catch(() => [] as Track[]),
    ),
  );
  const excluded = new Set([...usedTrackIds, ...recent]);
  const pool = batches
    .flat()
    .filter(
      (track) =>
        Boolean(track.id) &&
        !isLocalTrackId(track.id) &&
        !excluded.has(track.id) &&
        isAllowedMixTrack(track),
    );
  const tracks = spaceArtists(freshRecommendations(pool)).slice(
    0,
    TARGET_MIX_TRACKS,
  );
  if (tracks.length < 5) return null;
  return {
    id: "mix-discover",
    title: "Discover Mix",
    description:
      "Fresh artists and hidden gems picked from your listening taste",
    clusterArtists: clusterArtistsOf(tracks, 4),
    cover: tracks[0]?.cover,
    trackCount: tracks.length,
    tracks,
  };
}

async function buildThemedMix(
  config: ThemedMixConfig,
  deps: SupplementDailyMixesDeps,
  usedTrackIds: ReadonlySet<string>,
  signal: AbortSignal,
): Promise<DailyMixItem | null> {
  if (signal.aborted) return null;
  const searched = await deps
    .searchTracks(config.searchQuery, signal)
    .catch(() => [] as Track[]);
  const filtered = searched.filter(
    (track) =>
      Boolean(track.id) &&
      !isLocalTrackId(track.id) &&
      !usedTrackIds.has(track.id) &&
      isAllowedMixTrack(track),
  );
  const seed = filtered[0];
  let expanded: Track[] = filtered;
  if (seed && filtered.length < TARGET_MIX_TRACKS && !signal.aborted) {
    const radio = await deps
      .getRadio(seed.id, TARGET_MIX_TRACKS, signal)
      .then((res) => res.items)
      .catch(() => [] as Track[]);
    expanded = [
      ...filtered,
      ...radio.filter(
        (track) =>
          Boolean(track.id) &&
          !isLocalTrackId(track.id) &&
          !usedTrackIds.has(track.id) &&
          isAllowedMixTrack(track),
      ),
    ];
  }
  const tracks = spaceArtists(freshRecommendations(expanded)).slice(
    0,
    TARGET_MIX_TRACKS,
  );
  if (tracks.length < 5) return null;
  return {
    id: config.id,
    title: config.title,
    description: config.description,
    clusterArtists: clusterArtistsOf(tracks, 4),
    cover: tracks[0]?.cover,
    trackCount: tracks.length,
    tracks,
  };
}

/**
 * Augments server Daily Mixes so users get up to 6 numbered Daily Mixes plus
 * personalized Discover, Chill, and Energy mixes.
 */
export async function supplementDailyMixes(
  response: DailyMixesResponse,
  deps: SupplementDailyMixesDeps,
  recent: ReadonlySet<string>,
): Promise<DailyMixesResponse> {
  const signal = AbortSignal.timeout(EXTRA_MIX_TIMEOUT_MS);
  const existing = response.items.map((mix) => {
    const filteredTracks = filterMixTracks(mix.tracks ?? []);
    return {
      ...mix,
      tracks: filteredTracks,
      trackCount: filteredTracks.length,
    };
  });
  const usedTrackIds = new Set<string>();
  const usedAnchorArtists = new Set<string>();

  for (const mix of existing) {
    for (const artist of mix.clusterArtists ?? []) {
      const clean = artist.trim().toLowerCase();
      if (clean) usedAnchorArtists.add(clean);
    }
    for (const track of mix.tracks ?? []) {
      if (track.id) usedTrackIds.add(track.id);
    }
    const openerArtist = mix.tracks?.[0] ? primaryArtistKey(mix.tracks[0]) : "";
    if (openerArtist) usedAnchorArtists.add(openerArtist);
  }

  const neededNumbered = Math.max(0, TARGET_NUMBERED_MIXES - existing.length);
  const seedCandidates =
    neededNumbered > 0 || existing.length === 0
      ? filterMixTracks(await deps.getSeedTracks().catch(() => [] as Track[]))
      : [];

  // Pick distinct anchor artists not already headlining existing daily mixes
  const extraSeeds: Track[] = [];
  const pickedArtists = new Set<string>(usedAnchorArtists);
  for (const track of seedCandidates) {
    if (!track.id || isLocalTrackId(track.id)) continue;
    const key = primaryArtistKey(track);
    if (!key || pickedArtists.has(key)) continue;
    pickedArtists.add(key);
    extraSeeds.push(track);
    if (extraSeeds.length >= neededNumbered) break;
  }

  const startNum = nextMixNumber(existing);
  const numberedPromises = extraSeeds.map(
    async (seed, idx): Promise<DailyMixItem | null> => {
      const tracks = await buildRadioMix(
        [seed],
        deps,
        usedTrackIds,
        recent,
        signal,
      );
      if (tracks.length < 5) return null;
      const mixNum = startNum + idx;
      const artists = clusterArtistsOf(tracks, 4);
      const anchor = primaryArtistName(seed);
      if (
        anchor &&
        !artists.some((a) => a.toLowerCase() === anchor.toLowerCase())
      ) {
        artists.unshift(anchor);
      }
      const finalArtists = artists.slice(0, 4);
      return {
        id: `daily-mix-extra-${mixNum}`,
        title: `Daily Mix ${mixNum}`,
        description:
          finalArtists.length > 0
            ? `${finalArtists.join(", ")} and more`
            : `Daily Mix ${mixNum}`,
        clusterArtists: finalArtists,
        cover: tracks[0]?.cover ?? seed.cover,
        trackCount: tracks.length,
        tracks,
      };
    },
  );

  // Collect diverse seeds across existing mixes + user history for Discover Mix
  const discoverSeedPool: Track[] = [];
  const seenDiscoverArtists = new Set<string>();
  for (const track of [
    ...existing.flatMap((mix) => mix.tracks.slice(0, 2)),
    ...seedCandidates,
  ]) {
    if (!track.id || isLocalTrackId(track.id)) continue;
    const key = primaryArtistKey(track);
    if (key && seenDiscoverArtists.has(key)) continue;
    if (key) seenDiscoverArtists.add(key);
    discoverSeedPool.push(track);
    if (discoverSeedPool.length >= 4) break;
  }

  const existingIds = new Set(existing.map((m) => m.id));
  const discoverPromise = existingIds.has("mix-discover")
    ? Promise.resolve(null)
    : buildDiscoverWeeklyMix(
        discoverSeedPool,
        deps,
        usedTrackIds,
        recent,
        signal,
      );

  const themedPromises = THEMED_MIXES.filter(
    (cfg) => !existingIds.has(cfg.id),
  ).map((cfg) => buildThemedMix(cfg, deps, usedTrackIds, signal));

  const [extraNumbered, discoverMix, ...themedMixes] = await Promise.all([
    Promise.all(numberedPromises),
    discoverPromise,
    ...themedPromises,
  ]);

  const additions: DailyMixItem[] = [
    ...extraNumbered.filter((item): item is DailyMixItem => Boolean(item)),
    ...(discoverMix ? [discoverMix] : []),
    ...themedMixes.filter((item): item is DailyMixItem => Boolean(item)),
  ];

  // Deduplicate tracks across newly generated extra mixes while preserving existing mixes
  const finalItems: DailyMixItem[] = [...existing];
  const globalSeen = new Set(usedTrackIds);
  for (const mix of additions) {
    const uniqueTracks = mix.tracks.filter((track) => {
      if (globalSeen.has(track.id)) return false;
      globalSeen.add(track.id);
      return true;
    });
    if (uniqueTracks.length < 4) continue;
    finalItems.push({
      ...mix,
      tracks: uniqueTracks,
      trackCount: uniqueTracks.length,
      cover: mix.cover ?? uniqueTracks[0]?.cover,
    });
  }

  return { ...response, items: finalItems };
}

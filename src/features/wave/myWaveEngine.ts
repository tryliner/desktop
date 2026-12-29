import { api, toClientTrack } from "@/shared/api";
import { clientCatalog } from "@/shared/api/clientCatalog";
import {
  recommendationHistory,
  recommendationHistoryOwner,
} from "@/shared/api/recentRecommendationHistory";
import {
  likedTracksSnapshot,
  loadLikedTracks,
} from "@/features/library/hooks/useLikedTracks";
import {
  getFeaturedChartCards,
  getFeaturedMoodCards,
} from "@/features/discover/data/catalog";
import { loadDiscoverPlaylist } from "@/features/discover/lib/discoverGenerator";
import { isLocalTrackId } from "@/shared/media/local";
import { isAllowedMixTrack } from "@/shared/utils/mixTrackFilter";
import { freshRecommendations } from "@/shared/utils/recommendationOrder";
import type { Track } from "@/shared/types";
import { useMyWaveStore, type WaveBalance } from "./myWaveStore";

export interface WaveHistoryEntry {
  track: Track;
  listenedAtMs?: number;
  skipped?: boolean;
  completed?: boolean;
}

export interface MyWaveSources {
  getHistory: () => Promise<WaveHistoryEntry[]>;
  getLikedTracks: () => Promise<Track[]>;
  getDailyMixTracks: () => Promise<Track[]>;
  getRelatedTracks: (
    seedId: string,
    excludeIds: string[],
    waveId: string,
  ) => Promise<Track[]>;
  getFallbackTracks: () => Promise<Track[]>;
}

export interface BuildMyWaveOptions {
  balance?: WaveBalance;
  batchSize?: number;
  currentQueue?: readonly Track[];
  recentWaveIds?: readonly string[];
  seedTrack?: Track | null;
  waveId?: string;
  random?: () => number;
}

export interface MyWaveBatchResult {
  tracks: Track[];
  tasteArtists: string[];
  coldStart: boolean;
  familiarCount: number;
  discoveryCount: number;
  sourceErrors: number;
}

const DEFAULT_BATCH_SIZE = 20;
const RECENT_HISTORY_COOLDOWN_MS = 2 * 60 * 60 * 1000; // avoid tracks just played in the last 2h

const FAMILIAR_RATIO: Record<WaveBalance, number> = {
  familiar: 0.65,
  balanced: 0.4,
  discovery: 0.2,
};

function normalizeText(value: string): string {
  return value.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
}

export function primaryArtistKey(track: Track): string {
  const first =
    track.artistList?.[0]?.name || track.artists?.split(",")[0] || "";
  return normalizeText(first);
}

function primaryArtistLabel(track: Track): string {
  return (
    track.artistList?.[0]?.name?.trim() ||
    track.artists?.split(",")[0]?.trim() ||
    ""
  );
}

function recordingKey(track: Track): string {
  const artist = primaryArtistKey(track);
  const title = normalizeText(track.title || "")
    .replace(/\s*[[(](?:official (?:music )?video|official audio)[\])]$/i, "")
    .trim();
  return artist && title ? `${artist}::${title}` : track.id;
}

function shuffleWith<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Strongly spaces artists across a batch and across refill boundaries:
 * - Avoids consecutive tracks from the same primary artist whenever another artist exists
 * - Drains high-frequency artists smoothly once safe (distance >= 2) so they never clump at the tail
 * - Otherwise prefers a 3+ track gap between repeats of the same artist
 */
export function spaceWaveArtists(
  tracks: readonly Track[],
  trailing: readonly Track[] = [],
): Track[] {
  const result: Track[] = [];
  const pool = [...tracks];
  const recentArtists = trailing.slice(-3).map(primaryArtistKey);

  const remainingCounts = new Map<string, number>();
  for (const item of pool) {
    const key = primaryArtistKey(item);
    if (key) remainingCounts.set(key, (remainingCounts.get(key) ?? 0) + 1);
  }

  while (pool.length > 0) {
    let bestIdx = 0;
    let bestScore = Infinity;
    const windowLimit = Math.min(pool.length, 24);
    const poolLen = pool.length;

    for (let i = 0; i < windowLimit; i++) {
      const artist = primaryArtistKey(pool[i]);
      let penalty = 0;
      if (artist) {
        const lastIdx = recentArtists.lastIndexOf(artist);
        if (lastIdx >= 0) {
          const distance = recentArtists.length - lastIdx;
          penalty = distance === 1 ? 1000 : distance === 2 ? 25 : 8;
        }
        const rem = remainingCounts.get(artist) ?? 0;
        if (rem > 1) {
          // Higher remaining density drains earlier once not immediately consecutive
          penalty -= (rem / poolLen) * 60;
        }
      }
      // Small positional preference to preserve interleaved familiar/discovery cadence
      const totalScore = penalty + i * 0.25;
      if (totalScore < bestScore) {
        bestScore = totalScore;
        bestIdx = i;
      }
    }

    const [chosen] = pool.splice(bestIdx, 1);
    const chosenArtist = primaryArtistKey(chosen);
    if (chosenArtist) {
      const nextCount = (remainingCounts.get(chosenArtist) ?? 1) - 1;
      if (nextCount <= 0) remainingCounts.delete(chosenArtist);
      else remainingCounts.set(chosenArtist, nextCount);
    }
    result.push(chosen);
    recentArtists.push(chosenArtist);
    if (recentArtists.length > 3) recentArtists.shift();
  }

  return result;
}

function pickDiverseSeeds(
  liked: readonly Track[],
  history: readonly WaveHistoryEntry[],
  seedTrack: Track | null | undefined,
  maxSeeds: number,
  random: () => number,
): Track[] {
  const candidates: Track[] = [];
  if (seedTrack && !isLocalTrackId(seedTrack.id)) {
    candidates.push(seedTrack);
  }

  const goodHistory = history
    .filter((entry) => !entry.skipped && !isLocalTrackId(entry.track.id))
    .map((entry) => entry.track);
  const recentLiked = shuffleWith(
    liked.filter((t) => !isLocalTrackId(t.id)),
    random,
  );
  const shuffledHistory = shuffleWith(goodHistory, random);

  // Interleave liked & history seeds
  const maxLen = Math.max(recentLiked.length, shuffledHistory.length);
  for (let i = 0; i < maxLen; i++) {
    if (recentLiked[i]) candidates.push(recentLiked[i]);
    if (shuffledHistory[i]) candidates.push(shuffledHistory[i]);
  }

  const chosen: Track[] = [];
  const seenIds = new Set<string>();
  const seenArtists = new Set<string>();

  for (const track of candidates) {
    if (seenIds.has(track.id)) continue;
    const artist = primaryArtistKey(track);
    if (artist && seenArtists.has(artist)) continue;
    seenIds.add(track.id);
    if (artist) seenArtists.add(artist);
    chosen.push(track);
    if (chosen.length >= maxSeeds) break;
  }

  if (chosen.length < maxSeeds) {
    for (const track of candidates) {
      if (seenIds.has(track.id)) continue;
      seenIds.add(track.id);
      chosen.push(track);
      if (chosen.length >= maxSeeds) break;
    }
  }

  return chosen;
}

function extractTopTasteArtists(
  liked: readonly Track[],
  history: readonly WaveHistoryEntry[],
): string[] {
  const counts = new Map<string, { label: string; score: number }>();
  const bump = (track: Track, weight: number) => {
    const key = primaryArtistKey(track);
    const label = primaryArtistLabel(track);
    if (!key || !label) return;
    const existing = counts.get(key);
    if (existing) {
      existing.score += weight;
    } else {
      counts.set(key, { label, score: weight });
    }
  };
  for (const track of liked.slice(0, 60)) bump(track, 2);
  for (const entry of history.slice(0, 40)) {
    bump(entry.track, entry.skipped ? 0.25 : entry.completed ? 2 : 1.2);
  }
  return [...counts.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((entry) => entry.label);
}

export async function buildMyWaveBatch(
  sources: MyWaveSources,
  options: BuildMyWaveOptions = {},
): Promise<MyWaveBatchResult> {
  const balance = options.balance ?? "balanced";
  const batchSize = options.batchSize ?? DEFAULT_BATCH_SIZE;
  const currentQueue = options.currentQueue ?? [];
  const recentWaveIds = options.recentWaveIds ?? [];
  const random = options.random ?? Math.random;
  const waveId =
    options.waveId ??
    `my-wave-${Date.now().toString(36)}-${Math.floor(random() * 1e6).toString(36)}`;

  let sourceErrors = 0;

  const [historyRes, likedRes, mixesRes] = await Promise.allSettled([
    sources.getHistory(),
    sources.getLikedTracks(),
    sources.getDailyMixTracks(),
  ]);

  const history =
    historyRes.status === "fulfilled"
      ? historyRes.value.filter(
          (entry) =>
            entry.track?.id &&
            !isLocalTrackId(entry.track.id) &&
            isAllowedMixTrack(entry.track),
        )
      : ((sourceErrors += 1), []);
  const liked =
    likedRes.status === "fulfilled"
      ? likedRes.value.filter(
          (t) => t?.id && !isLocalTrackId(t.id) && isAllowedMixTrack(t),
        )
      : ((sourceErrors += 1), []);
  const mixTracks =
    mixesRes.status === "fulfilled"
      ? mixesRes.value.filter(
          (t) => t?.id && !isLocalTrackId(t.id) && isAllowedMixTrack(t),
        )
      : ((sourceErrors += 1), []);

  const coldStart = history.length + liked.length < 4;
  const tasteArtists = extractTopTasteArtists(liked, history);

  const now = Date.now();
  const veryRecentHistoryIds = new Set(
    history
      .filter(
        (entry) =>
          entry.listenedAtMs &&
          now - entry.listenedAtMs < RECENT_HISTORY_COOLDOWN_MS,
      )
      .map((entry) => entry.track.id),
  );

  // Build familiar pool: liked tracks + completed/non-skipped history tracks
  const familiarRaw: Track[] = [];
  const likedSet = new Set(liked.map((t) => t.id));
  const historySet = new Set(history.map((e) => e.track.id));
  const familiarSet = new Set([...likedSet, ...historySet]);

  for (const track of shuffleWith(liked, random)) {
    familiarRaw.push(track);
  }
  for (const entry of shuffleWith(
    history.filter((e) => !e.skipped),
    random,
  )) {
    familiarRaw.push(entry.track);
  }

  // Pick diverse seeds for related-track discovery
  const seeds = pickDiverseSeeds(liked, history, options.seedTrack, 3, random);
  const excludeIds = Array.from(
    new Set([...currentQueue.map((t) => t.id), ...recentWaveIds.slice(-40)]),
  ).filter((id) => !isLocalTrackId(id));

  const relatedResults = await Promise.allSettled(
    seeds.map((seed) => sources.getRelatedTracks(seed.id, excludeIds, waveId)),
  );

  const relatedGroups: Track[][] = [];
  for (const res of relatedResults) {
    if (res.status === "fulfilled") {
      relatedGroups.push(
        res.value.filter(
          (t) => t?.id && !isLocalTrackId(t.id) && isAllowedMixTrack(t),
        ),
      );
    } else {
      sourceErrors += 1;
    }
  }

  // Interleave related tracks across seeds so no single seed dominates
  const relatedInterleaved: Track[] = [];
  for (let i = 0; relatedGroups.some((group) => i < group.length); i++) {
    for (const group of relatedGroups) {
      if (group[i]) relatedInterleaved.push(group[i]);
    }
  }

  // Discovery pool: related tracks + unfamiliar daily mix tracks
  const discoveryRaw: Track[] = [
    ...relatedInterleaved.filter((t) => !familiarSet.has(t.id)),
    ...shuffleWith(
      mixTracks.filter((t) => !familiarSet.has(t.id)),
      random,
    ),
    ...relatedInterleaved.filter((t) => familiarSet.has(t.id)),
  ];

  // Fallback tracks when cold-start OR candidate pool is thin OR sources failed
  let fallbackTracks: Track[] = [];
  if (coldStart || familiarRaw.length + discoveryRaw.length < batchSize * 1.5) {
    try {
      fallbackTracks = (await sources.getFallbackTracks()).filter(
        (t) => t?.id && !isLocalTrackId(t.id) && isAllowedMixTrack(t),
      );
    } catch {
      sourceErrors += 1;
    }
  }

  for (const track of shuffleWith(fallbackTracks, random)) {
    discoveryRaw.push(track);
  }

  const queueIds = new Set(currentQueue.map((t) => t.id));
  const queueRecordings = new Set(currentQueue.map(recordingKey));
  const recentWaveSet = new Set(recentWaveIds);

  const filterFresh = (
    pool: Track[],
    strictRecent: boolean,
    seenIds: Set<string>,
    seenRecs: Set<string>,
  ): Track[] => {
    const out: Track[] = [];
    for (const track of pool) {
      if (!track.id || isLocalTrackId(track.id) || !isAllowedMixTrack(track))
        continue;
      if (queueIds.has(track.id) || seenIds.has(track.id)) continue;
      const rec = recordingKey(track);
      if (queueRecordings.has(rec) || seenRecs.has(rec)) continue;
      if (
        strictRecent &&
        (recentWaveSet.has(track.id) || veryRecentHistoryIds.has(track.id))
      ) {
        continue;
      }
      seenIds.add(track.id);
      seenRecs.add(rec);
      out.push(track);
    }
    return out;
  };

  // First pass: strict deduplication against queue + recent wave + very recent history
  const usedIds = new Set<string>();
  const usedRecs = new Set<string>();
  const familiarFresh = filterFresh(familiarRaw, true, usedIds, usedRecs);
  const discoveryFresh = filterFresh(discoveryRaw, true, usedIds, usedRecs);

  // Second pass (only if strict pool isn't enough): relax recent cooldown, never duplicate current queue
  if (familiarFresh.length + discoveryFresh.length < batchSize) {
    familiarFresh.push(...filterFresh(familiarRaw, false, usedIds, usedRecs));
    discoveryFresh.push(...filterFresh(discoveryRaw, false, usedIds, usedRecs));
  }

  // Balance familiar vs discovery
  const targetFamiliar = coldStart
    ? Math.min(familiarFresh.length, Math.round(batchSize * 0.25))
    : Math.min(
        familiarFresh.length,
        Math.round(batchSize * FAMILIAR_RATIO[balance]),
      );
  const targetDiscovery = Math.min(
    discoveryFresh.length,
    batchSize - targetFamiliar,
  );
  const extraFamiliar = Math.min(
    familiarFresh.length - targetFamiliar,
    batchSize - targetFamiliar - targetDiscovery,
  );

  const pickedFamiliar = familiarFresh.slice(0, targetFamiliar + extraFamiliar);
  const pickedDiscovery = discoveryFresh.slice(0, targetDiscovery);

  // Interleave familiar & discovery smoothly according to ratio
  const interleaved: Track[] = [];
  let fIdx = 0;
  let dIdx = 0;
  const totalPicked = pickedFamiliar.length + pickedDiscovery.length;
  const familiarTargetRate =
    totalPicked > 0 ? pickedFamiliar.length / totalPicked : 0;

  while (fIdx < pickedFamiliar.length || dIdx < pickedDiscovery.length) {
    const currentRate = interleaved.length > 0 ? fIdx / interleaved.length : 0;
    const wantFamiliar =
      fIdx < pickedFamiliar.length &&
      (dIdx >= pickedDiscovery.length || currentRate < familiarTargetRate);
    if (wantFamiliar) {
      interleaved.push(pickedFamiliar[fIdx++]);
    } else if (dIdx < pickedDiscovery.length) {
      interleaved.push(pickedDiscovery[dIdx++]);
    }
  }

  // Final dedupe safeguard & strong artist spacing respecting the tail of currentQueue
  const deduped = freshRecommendations(interleaved, currentQueue);
  const spaced = spaceWaveArtists(deduped, currentQueue).slice(0, batchSize);

  const familiarCount = spaced.filter((t) => familiarSet.has(t.id)).length;
  return {
    tracks: spaced,
    tasteArtists,
    coldStart,
    familiarCount,
    discoveryCount: spaced.length - familiarCount,
    sourceErrors,
  };
}

export function createDefaultMyWaveSources(): MyWaveSources {
  return {
    async getHistory() {
      const res = await api.getHistory(undefined, 60);
      return (res.items ?? [])
        .filter((item) => Boolean(item.track?.id))
        .map((item) => ({
          track: toClientTrack(item.track),
          listenedAtMs: item.listenedAt
            ? Date.parse(item.listenedAt)
            : undefined,
          skipped: item.skipped,
          completed: item.completed,
        }));
    },

    async getLikedTracks() {
      const snap = likedTracksSnapshot();
      if (snap.tracks.length > 0) return snap.tracks;
      await loadLikedTracks();
      const after = likedTracksSnapshot();
      if (after.tracks.length > 0) return after.tracks;
      const page = await api.listLikedTracks(100);
      return page.items.map(({ track }) => toClientTrack(track));
    },

    async getDailyMixTracks() {
      const res = await api.getDailyMixes();
      return (res.items ?? []).flatMap((mix) =>
        (mix.tracks ?? []).map((t) => toClientTrack(t)),
      );
    },

    async getRelatedTracks(seedId, excludeIds) {
      const excluded = new Set(excludeIds);
      const recent = recommendationHistory.recent(recommendationHistoryOwner());
      const res = await clientCatalog.getRadio(seedId, 30);
      const available = res.items.filter((item) => !excluded.has(item.id));
      const ordered = [
        ...available.filter((item) => !recent.has(item.id)),
        ...available.filter((item) => recent.has(item.id)),
      ];
      return ordered.map(toClientTrack);
    },

    async getFallbackTracks() {
      const collected: Track[] = [];
      const [pop7d, pop24h] = await Promise.allSettled([
        api.getPopularTracks("7d", 40),
        api.getPopularTracks("24h", 30),
      ]);
      if (pop7d.status === "fulfilled") {
        collected.push(
          ...(pop7d.value.items ?? []).map((item) => toClientTrack(item.track)),
        );
      }
      if (pop24h.status === "fulfilled") {
        collected.push(
          ...(pop24h.value.items ?? []).map((item) =>
            toClientTrack(item.track),
          ),
        );
      }
      if (collected.length < 15) {
        const discoverCard =
          getFeaturedChartCards("en")[0] ?? getFeaturedMoodCards()[0];
        if (discoverCard) {
          const loaded = await loadDiscoverPlaylist(discoverCard.id).catch(
            () => null,
          );
          if (loaded?.tracks?.length) collected.push(...loaded.tracks);
        }
      }
      return collected;
    },
  };
}

export async function resolveWaveSeedForArtist(
  artistName: string | null | undefined,
): Promise<Track | null> {
  const target = artistName ? normalizeText(artistName) : "";
  if (!target) return null;
  const matches = (track: Track) => {
    if (!track.id || isLocalTrackId(track.id) || !isAllowedMixTrack(track)) {
      return false;
    }
    return (
      primaryArtistKey(track) === target ||
      normalizeText(track.artists).includes(target)
    );
  };
  const liked = likedTracksSnapshot().tracks;
  const fromLiked = liked.find(matches);
  if (fromLiked) return fromLiked;
  const history = await api.getHistory(undefined, 60).catch(() => null);
  const fromHistory = history?.items
    ?.map((item) => toClientTrack(item.track))
    .find(matches);
  return fromHistory ?? null;
}

export async function generateMyWaveBatch(
  options: Omit<BuildMyWaveOptions, "recentWaveIds" | "balance"> & {
    balance?: WaveBalance;
  } = {},
): Promise<MyWaveBatchResult> {
  const waveStore = useMyWaveStore.getState();
  const balance = options.balance ?? waveStore.balance;
  const result = await buildMyWaveBatch(createDefaultMyWaveSources(), {
    ...options,
    balance,
    recentWaveIds: waveStore.recentIds,
  });
  if (result.tracks.length > 0) {
    waveStore.rememberTracks(result.tracks.map((t) => t.id));
  }
  waveStore.setMeta({
    tasteArtists: result.tasteArtists,
    coldStart: result.coldStart,
  });
  return result;
}

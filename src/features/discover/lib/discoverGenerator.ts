import { mediaUrl, toClientTrack } from "@/shared/api";
import type { SearchResult, Track as CatalogTrack } from "@/shared/contracts";
import type { Track } from "@/shared/types";
import { asArray, asRecord, walkRecords } from "@/shared/utils/json";
import { isAllowedMixTrack } from "@/shared/utils/mixTrackFilter";
import {
  freshRecommendations,
  spaceArtists,
} from "@/shared/utils/recommendationOrder";
import {
  innertubeCatalog,
  isJunkVideo,
  mapInnertubeBrowseTracks,
  postInnertube,
} from "@/shared/youtube";
import {
  hashDiscoverString,
  resolveDiscoverCardById,
  todayDiscoverSeed,
  type DiscoverCoverMeta,
  type DiscoverPlaylistCardItem,
} from "../data/catalog";

export interface ExternalChartEntry {
  rank: number;
  title: string;
  artist: string;
  artists: string[];
  source?: string;
}

export interface GeneratedDiscoverCollection {
  type: "playlist";
  title: string;
  author: string;
  description: string;
  coverUrl: string;
  tracks: Track[];
  discoverMeta: DiscoverCoverMeta;
  canRegenerate: boolean;
  isGeneratedMix: boolean;
}

export interface DiscoverGeneratorDeps {
  fetchExternalChart?: (
    countryCode: string,
    signal?: AbortSignal,
  ) => Promise<ExternalChartEntry[] | null>;
  browseCharts: (gl: string, signal?: AbortSignal) => Promise<unknown>;
  search: (
    query: string,
    type: "track" | "playlist",
    signal?: AbortSignal,
  ) => Promise<SearchResult[]>;
  getPlaylist: (
    id: string,
    signal?: AbortSignal,
  ) => Promise<{ tracks: CatalogTrack[] }>;
  getRadio: (
    trackId: string,
    limit: number,
    signal?: AbortSignal,
  ) => Promise<{ items: CatalogTrack[] }>;
}

const DEFAULT_DEPS: DiscoverGeneratorDeps = {
  fetchExternalChart: async (countryCode) => {
    const fetcher =
      typeof window !== "undefined"
        ? window.linerElectron?.fetchCountryChart
        : undefined;
    if (typeof fetcher !== "function") return null;
    try {
      const res = await fetcher(countryCode);
      return res?.entries?.length ? res.entries : null;
    } catch {
      return null;
    }
  },
  browseCharts: (gl, signal) =>
    postInnertube("browse", { browseId: "FEmusic_charts" }, { gl, signal }),
  search: (query, type, signal) => innertubeCatalog.search(query, type, signal),
  getPlaylist: (id, signal) => innertubeCatalog.getPlaylist(id, signal),
  getRadio: (trackId, limit, signal) =>
    innertubeCatalog.getRadio(trackId, { k: limit, signal }),
};

const RESOLVED_CHART_CACHE_TTL_MS = 60 * 60 * 1000;
const resolvedChartCache = new Map<
  string,
  { expiresAt: number; tracks: CatalogTrack[] }
>();

export function clearResolvedChartCache(): void {
  resolvedChartCache.clear();
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: readonly T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function normalizeMatchText(value: string): string {
  return value
    .replace(/[łŁ]/g, "l")
    .replace(/[øØ]/g, "o")
    .replace(/[ß]/g, "ss")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripTitleDecorators(title: string): string {
  return title
    .replace(
      /\s*[[(](?:feat\.?|ft\.?|with|w\/|official\b[^)\]]*|audio|lyric[s]?|music\s*video|visualizer|radio\s*edit|single\s*version|explicit|clean)[^)\]]*[\])]/gi,
      "",
    )
    .replace(/\s+-\s+(?:single|official\b.*)$/i, "")
    .trim();
}

function tokenOverlapScore(expected: string, actual: string): number {
  const expectedTokens = expected.split(" ").filter((t) => t.length > 0);
  const actualTokens = new Set(actual.split(" ").filter((t) => t.length > 0));
  if (expectedTokens.length === 0 || actualTokens.size === 0) return 0;
  let hits = 0;
  for (const token of expectedTokens) {
    if (actualTokens.has(token)) hits += 1;
  }
  return hits / expectedTokens.length;
}

const STRONG_DERIVATIVE_RE =
  /\b(?:sped\s*up|slowed|reverb|nightcore|8d\s*audio|karaoke|instrumental|tribute|parody|tutorial|reaction|piano\s*cover|lullaby|chipmunk|bass\s*boosted)\b/i;
const SOFT_DERIVATIVE_RE =
  /\b(?:remix|acoustic|live|cover|mashup|edit|stripped|orchestral|demo)\b/i;

export function scoreChartCandidate(
  entry: ExternalChartEntry,
  candidate: CatalogTrack,
): number {
  if (
    !candidate?.id ||
    !candidate.title ||
    isJunkVideo(candidate.title, entry.title) ||
    !isAllowedMixTrack(candidate)
  ) {
    return Number.NEGATIVE_INFINITY;
  }

  const rawTitle = normalizeMatchText(entry.title);
  const cleanEntryTitle = normalizeMatchText(stripTitleDecorators(entry.title));
  const rawCandidateTitle = normalizeMatchText(candidate.title);
  const cleanCandidateTitle = normalizeMatchText(
    stripTitleDecorators(candidate.title),
  );

  let score = 0;

  // Title relevance
  if (
    cleanEntryTitle &&
    (cleanCandidateTitle === cleanEntryTitle || rawCandidateTitle === rawTitle)
  ) {
    score += 110;
  } else if (
    cleanEntryTitle &&
    (cleanCandidateTitle.includes(cleanEntryTitle) ||
      cleanEntryTitle.includes(cleanCandidateTitle))
  ) {
    score += 75;
  } else {
    const overlap = Math.max(
      tokenOverlapScore(cleanEntryTitle || rawTitle, cleanCandidateTitle),
      tokenOverlapScore(rawTitle, rawCandidateTitle),
    );
    score += Math.round(overlap * 60);
    if (overlap < 0.35) score -= 50;
  }

  // Artist relevance
  const expectedArtists = (
    entry.artists?.length ? entry.artists : [entry.artist]
  )
    .map(normalizeMatchText)
    .filter(Boolean);
  const primaryExpected = normalizeMatchText(entry.artist);
  const candidateArtists = (candidate.artists ?? [])
    .map((a) => normalizeMatchText(a.name))
    .filter(Boolean);

  let artistMatched = false;
  if (primaryExpected) {
    if (candidateArtists.some((a) => a === primaryExpected)) {
      score += 80;
      artistMatched = true;
    } else if (
      candidateArtists.some(
        (a) =>
          a.includes(primaryExpected) ||
          primaryExpected.includes(a) ||
          tokenOverlapScore(primaryExpected, a) >= 0.6,
      )
    ) {
      score += 55;
      artistMatched = true;
    }
  }

  if (!artistMatched && expectedArtists.length > 0) {
    const anyMatch = expectedArtists.some((exp) =>
      candidateArtists.some(
        (cand) => cand === exp || cand.includes(exp) || exp.includes(cand),
      ),
    );
    if (anyMatch) {
      score += 40;
      artistMatched = true;
    } else if (primaryExpected && rawCandidateTitle.includes(primaryExpected)) {
      score += 25;
      artistMatched = true;
    }
  }

  if (!artistMatched) {
    score -= 70;
  }

  // Penalize unwanted derivative versions unless the chart entry itself asks for one
  if (
    STRONG_DERIVATIVE_RE.test(candidate.title) &&
    !STRONG_DERIVATIVE_RE.test(entry.title)
  ) {
    score -= 130;
  }
  const softMatches = candidate.title.match(
    new RegExp(SOFT_DERIVATIVE_RE.source, "gi"),
  );
  if (softMatches) {
    const entryLower = entry.title.toLowerCase();
    for (const token of softMatches) {
      if (!entryLower.includes(token.toLowerCase())) {
        score -= 45;
        break;
      }
    }
  }

  // Prefer normal studio song duration (75s - 7m) over short clips/snippets
  if (typeof candidate.durationMs === "number" && candidate.durationMs > 0) {
    if (candidate.durationMs < 60_000) score -= 45;
    else if (
      candidate.durationMs >= 75_000 &&
      candidate.durationMs <= 420_000
    ) {
      score += 10;
    }
  }

  return score;
}

async function resolveExternalChartEntries(
  entries: readonly ExternalChartEntry[],
  deps: DiscoverGeneratorDeps,
  target: number,
  signal?: AbortSignal,
): Promise<CatalogTrack[]> {
  const slice = entries.slice(0, Math.min(entries.length, target + 8));
  const resolved: Array<CatalogTrack | null> = Array.from(
    { length: slice.length },
    () => null,
  );
  const CONCURRENCY = 6;
  let cursor = 0;

  async function worker() {
    while (cursor < slice.length && !signal?.aborted) {
      const idx = cursor++;
      const entry = slice[idx];
      const cleanTitle = stripTitleDecorators(entry.title) || entry.title;
      const query = `${entry.artist} ${cleanTitle}`.trim();
      const results = await deps
        .search(query, "track", signal)
        .catch((): SearchResult[] => []);
      const candidates = results.filter(
        (item): item is Extract<SearchResult, { type: "track" }> =>
          item.type === "track",
      );
      if (candidates.length === 0) continue;

      let bestTrack: CatalogTrack | null = null;
      let bestScore = 25; // minimum confidence threshold so random unrelated songs are skipped
      for (const candidate of candidates.slice(0, 8)) {
        const s = scoreChartCandidate(entry, candidate);
        if (s > bestScore) {
          bestScore = s;
          bestTrack = candidate;
        }
      }
      if (bestTrack) {
        resolved[idx] = bestTrack;
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, slice.length) }, worker),
  );

  // Preserve exact chart rank order and deduplicate recordings
  const ordered = resolved.filter((t): t is CatalogTrack => Boolean(t));
  return freshRecommendations(ordered).slice(0, target);
}

function extractChartPlaylistIds(body: unknown): string[] {
  const ranked: { id: string; priority: number }[] = [];
  const seen = new Set<string>();

  const consider = (browseId: unknown, label: string) => {
    if (typeof browseId !== "string" || !browseId) return;
    if (!/^(VL|PL|RDCLAK)/.test(browseId)) return;
    if (seen.has(browseId)) return;
    seen.add(browseId);
    const lower = label.toLowerCase();
    let priority = 10;
    if (/top\s*(100|50)?\s*songs/i.test(lower)) priority = 100;
    else if (/top\s*music\s*videos/i.test(lower)) priority = 70;
    else if (/trending|viral/i.test(lower)) priority = 60;
    else if (/chart|top/i.test(lower)) priority = 40;
    ranked.push({ id: browseId, priority });
  };

  walkRecords(body, (record) => {
    const browse = asRecord(record.browseEndpoint);
    if (browse && typeof browse.browseId === "string") {
      const textParts: string[] = [];
      for (const run of asArray(asRecord(record.title)?.runs)) {
        const text = asRecord(run)?.text;
        if (typeof text === "string") textParts.push(text);
      }
      if (typeof record.text === "string") textParts.push(record.text);
      consider(browse.browseId, textParts.join(" "));
    }
    const twoRow = asRecord(record.musicTwoRowItemRenderer);
    if (twoRow) {
      const navBrowse = asRecord(
        asRecord(twoRow.navigationEndpoint)?.browseEndpoint,
      );
      const titleRuns = asArray(asRecord(twoRow.title)?.runs)
        .map((r) => asRecord(r)?.text)
        .filter((t): t is string => typeof t === "string")
        .join(" ");
      consider(navBrowse?.browseId, titleRuns);
    }
    return false;
  });

  ranked.sort((a, b) => b.priority - a.priority);
  return ranked.map((r) => r.id);
}

function summarizeArtists(tracks: readonly Track[], fallback: string): string {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const track of tracks) {
    const raw = track.artistList?.[0]?.name || track.artists?.split(",")[0];
    const name = raw?.trim();
    if (
      !name ||
      name.toLowerCase() === "unknown" ||
      seen.has(name.toLowerCase())
    ) {
      continue;
    }
    seen.add(name.toLowerCase());
    names.push(name);
    if (names.length >= 4) break;
  }
  return names.length > 0 ? names.join(", ") : fallback;
}

function cleanCatalogTracks(
  tracks: readonly CatalogTrack[],
  query = "",
): CatalogTrack[] {
  return tracks.filter(
    (track) =>
      Boolean(track?.id) &&
      Boolean(track.title) &&
      !isJunkVideo(track.title, query) &&
      isAllowedMixTrack(track),
  );
}

async function generateChartTracks(
  card: DiscoverPlaylistCardItem,
  deps: DiscoverGeneratorDeps,
  signal?: AbortSignal,
): Promise<CatalogTrack[]> {
  const TARGET = 50;
  const collected: CatalogTrack[] = [];
  const push = (incoming: readonly CatalogTrack[]) => {
    const fresh = freshRecommendations(cleanCatalogTracks(incoming), collected);
    collected.push(...fresh);
  };

  // 1. Authoritative external country chart (Kworb Spotify Daily / Apple Music RSS / iTunes / Deezer).
  //    YouTube Music's FEmusic_charts ignores `gl` and returns the user's IP country (e.g. Poland for USA),
  //    so scraped country charts are our primary source of truth.
  const hasExternalSource = typeof deps.fetchExternalChart === "function";
  if (card.countryCode && hasExternalSource) {
    try {
      const entries = await deps.fetchExternalChart!(card.countryCode, signal);
      if (entries && entries.length > 0 && !signal?.aborted) {
        const matched = await resolveExternalChartEntries(
          entries,
          deps,
          TARGET,
          signal,
        );
        if (matched.length >= 15) {
          return matched.slice(0, TARGET);
        }
        push(matched);
      }
    } catch {
      // fall through to search fallbacks
    }
  }

  // 2. Country-targeted playlist search (preferred over FEmusic_charts when external charts failed,
  //    so regional charts still match the requested country instead of user IP geolocation).
  if (hasExternalSource && collected.length < 30 && !signal?.aborted) {
    for (const query of card.searchQueries.slice(0, 2)) {
      if (collected.length >= TARGET || signal?.aborted) break;
      const results = await deps
        .search(query, "playlist", signal)
        .catch((): SearchResult[] => []);
      const playlists = results.filter(
        (item): item is Extract<SearchResult, { type: "playlist" }> =>
          item.type === "playlist",
      );
      for (const pl of playlists.slice(0, 2)) {
        if (collected.length >= TARGET || signal?.aborted) break;
        const details = await deps.getPlaylist(pl.id, signal).catch(() => null);
        if (details?.tracks?.length) push(details.tracks);
      }
    }
  }

  // 3. Legacy YouTube Music Charts browse fallback (used when no external chart source is wired,
  //    or when both external charts and playlist search returned too few tracks).
  if (
    collected.length < 15 &&
    card.countryCode &&
    card.countryCode !== "VIRAL" &&
    !signal?.aborted
  ) {
    try {
      const body = await deps.browseCharts(card.countryCode, signal);
      const playlistIds = extractChartPlaylistIds(body);
      for (const playlistId of playlistIds.slice(0, 2)) {
        if (collected.length >= TARGET || signal?.aborted) break;
        const details = await deps
          .getPlaylist(playlistId, signal)
          .catch(() => null);
        if (details?.tracks?.length) push(details.tracks);
      }
      if (collected.length < TARGET) {
        push(mapInnertubeBrowseTracks(body));
      }
    } catch {
      // fall through to playlist & track search
    }
  }

  // 4. Supplement via playlist search if not already tried above
  if (!hasExternalSource && collected.length < 30 && !signal?.aborted) {
    for (const query of card.searchQueries.slice(0, 2)) {
      if (collected.length >= TARGET || signal?.aborted) break;
      const results = await deps
        .search(query, "playlist", signal)
        .catch((): SearchResult[] => []);
      const playlists = results.filter(
        (item): item is Extract<SearchResult, { type: "playlist" }> =>
          item.type === "playlist",
      );
      for (const pl of playlists.slice(0, 2)) {
        if (collected.length >= TARGET || signal?.aborted) break;
        const details = await deps.getPlaylist(pl.id, signal).catch(() => null);
        if (details?.tracks?.length) push(details.tracks);
      }
    }
  }

  // 5. Fill remaining slots with direct track search and/or radio expansion
  if (collected.length < TARGET && !signal?.aborted) {
    const trackSearchQuery = card.searchQueries[card.searchQueries.length - 1];
    const results = await deps
      .search(trackSearchQuery, "track", signal)
      .catch((): SearchResult[] => []);
    const tracks: CatalogTrack[] = results.filter(
      (item): item is Extract<SearchResult, { type: "track" }> =>
        item.type === "track",
    );
    push(tracks);
  }

  if (collected.length > 0 && collected.length < TARGET && !signal?.aborted) {
    const seeds = collected.slice(0, 2);
    for (const seed of seeds) {
      if (collected.length >= TARGET || signal?.aborted) break;
      const radio = await deps
        .getRadio(seed.id, 30, signal)
        .catch(() => ({ items: [] as CatalogTrack[] }));
      push(radio.items);
    }
  }

  return collected.slice(0, TARGET);
}

async function generateMoodOrGenreTracks(
  card: DiscoverPlaylistCardItem,
  seed: string,
  deps: DiscoverGeneratorDeps,
  signal?: AbortSignal,
): Promise<CatalogTrack[]> {
  const TARGET = 35;
  const rng = mulberry32(hashDiscoverString(`${card.id}:${seed}`));
  const queries = seededShuffle(card.searchQueries, rng);
  const playlistQuery = queries[0] ?? card.title;
  const trackQueryA = queries[1] ?? `${card.title} songs`;
  const trackQueryB = queries[2] ?? queries[0] ?? card.title;

  const [playlistResults, trackResultsA, trackResultsB] = await Promise.all([
    deps
      .search(playlistQuery, "playlist", signal)
      .catch((): SearchResult[] => []),
    deps.search(trackQueryA, "track", signal).catch((): SearchResult[] => []),
    trackQueryB !== trackQueryA
      ? deps
          .search(trackQueryB, "track", signal)
          .catch((): SearchResult[] => [])
      : Promise.resolve([] as SearchResult[]),
  ]);

  const matchedPlaylists = playlistResults.filter(
    (item): item is Extract<SearchResult, { type: "playlist" }> =>
      item.type === "playlist",
  );
  // Pick 2 randomized playlists from the top 6 matches so every roll feels genuinely fresh
  const chosenPlaylists = seededShuffle(
    matchedPlaylists.slice(0, 6),
    rng,
  ).slice(0, 2);
  const fetchedPlaylists = await Promise.all(
    chosenPlaylists.map((pl) =>
      deps.getPlaylist(pl.id, signal).catch(() => ({ tracks: [] })),
    ),
  );

  const pool: CatalogTrack[] = [];
  for (const pl of fetchedPlaylists) {
    pool.push(...cleanCatalogTracks(pl.tracks, card.title));
  }
  for (const item of [...trackResultsA, ...trackResultsB]) {
    if (
      item.type === "track" &&
      !isJunkVideo(item.title, card.title) &&
      isAllowedMixTrack(item)
    ) {
      pool.push(item);
    }
  }

  let unique = freshRecommendations(pool);
  // Expand with 1-2 seeded radio seeds to blend in organic Spotify-like discovery tracks
  if (unique.length > 0 && !signal?.aborted) {
    const radioSeeds = seededShuffle(unique.slice(0, 12), rng).slice(
      0,
      unique.length < TARGET ? 2 : 1,
    );
    const radioBatches = await Promise.all(
      radioSeeds.map((track) =>
        deps.getRadio(track.id, 20, signal).catch(() => ({ items: [] })),
      ),
    );
    for (const batch of radioBatches) {
      unique = [
        ...unique,
        ...freshRecommendations(
          cleanCatalogTracks(batch.items, card.title),
          unique,
        ),
      ];
    }
  }

  const shuffled = seededShuffle(unique, rng);
  return spaceArtists(shuffled).slice(0, TARGET);
}

export async function loadDiscoverPlaylist(
  id: string,
  deps: DiscoverGeneratorDeps = DEFAULT_DEPS,
  signal?: AbortSignal,
): Promise<GeneratedDiscoverCollection> {
  const card = resolveDiscoverCardById(id);
  if (!card) {
    throw new Error(`Unknown discover playlist: ${id}`);
  }

  const effectiveSeed = card.seed || todayDiscoverSeed();
  const useChartCache = deps === DEFAULT_DEPS && card.kind === "chart";
  const cacheKey = `${card.id}:${effectiveSeed}`;
  let catalogTracks: CatalogTrack[];

  if (useChartCache) {
    const cached = resolvedChartCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      catalogTracks = cached.tracks;
    } else {
      catalogTracks = await generateChartTracks(card, deps, signal);
      if (catalogTracks.length >= 15) {
        if (resolvedChartCache.size >= 16) {
          const oldest = resolvedChartCache.keys().next().value;
          if (oldest) resolvedChartCache.delete(oldest);
        }
        resolvedChartCache.set(cacheKey, {
          expiresAt: Date.now() + RESOLVED_CHART_CACHE_TTL_MS,
          tracks: catalogTracks,
        });
      }
    }
  } else {
    catalogTracks =
      card.kind === "chart"
        ? await generateChartTracks(card, deps, signal)
        : await generateMoodOrGenreTracks(card, effectiveSeed, deps, signal);
  }

  const clientTracks = catalogTracks.map((track) => toClientTrack(track));
  const firstCover =
    clientTracks.find((track) => Boolean(track.coverUrl))?.coverUrl || "";
  const coverUrl = firstCover ? mediaUrl(firstCover) : "";

  const author =
    card.kind === "chart"
      ? "Liner Charts"
      : summarizeArtists(clientTracks, card.subtitle);

  return {
    type: "playlist",
    title: card.title,
    author,
    description: card.description,
    coverUrl,
    tracks: clientTracks,
    discoverMeta: card.cover,
    canRegenerate: card.canRegenerate,
    isGeneratedMix: true,
  };
}

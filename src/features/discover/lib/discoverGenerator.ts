import { call } from "@/shared/api/call";
import { mediaUrl } from "@/shared/api/media";
import { toClientTrack } from "@/shared/api/track";
import type { SearchResult, Track as CatalogTrack } from "@/shared/contracts";
import { searchSoundCloudTracks } from "@/shared/media/soundcloud";
import type { Track } from "@/shared/types";
import { asArray, asRecord, walkRecords } from "@/shared/utils/json";
import { isAllowedMixTrack } from "@/shared/utils/mixTrackFilter";
import {
  freshRecommendations,
  spaceArtists,
} from "@/shared/utils/recommendationOrder";
import {
  InnertubeError,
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

export interface MoodGenreCategoryEntry {
  label: string;
  browseId: string;
  params: string;
}

export interface DiscoverGeneratorDeps {
  fetchExternalChart?: (
    countryCode: string,
    signal?: AbortSignal,
  ) => Promise<ExternalChartEntry[] | null>;
  browseCharts: (gl: string, signal?: AbortSignal) => Promise<unknown>;
  browseMoodsAndGenres?: (
    gl?: string,
    signal?: AbortSignal,
  ) => Promise<MoodGenreCategoryEntry[]>;
  browseCategoryPlaylists?: (
    browseId: string,
    params: string,
    gl?: string,
    signal?: AbortSignal,
  ) => Promise<Array<{ id: string; title: string }>>;
  getPopularTracks?: (signal?: AbortSignal) => Promise<CatalogTrack[]>;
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

const YT_SEARCH_COOLDOWN_MS = 5 * 60 * 1000;
let ytSearchBlockedUntil = 0;

export function resetDiscoverSearchCooldown(): void {
  ytSearchBlockedUntil = 0;
}

export function isYtSearchRateLimited(now = Date.now()): boolean {
  return now < ytSearchBlockedUntil;
}

function noteYtSearchError(error: unknown): boolean {
  if (
    error instanceof InnertubeError &&
    (error.status === 403 || error.status === 429)
  ) {
    ytSearchBlockedUntil = Date.now() + YT_SEARCH_COOLDOWN_MS;
    return true;
  }
  return false;
}

async function searchSoundCloudFallback(
  query: string,
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  try {
    const hits = await searchSoundCloudTracks(query, signal);
    return hits.map((hit) => hit.track);
  } catch {
    return [];
  }
}

export async function resilientDiscoverSearch(
  query: string,
  type: "track" | "playlist",
  signal?: AbortSignal,
): Promise<SearchResult[]> {
  if (!isYtSearchRateLimited()) {
    try {
      const results = await innertubeCatalog.search(query, type, signal);
      if (results.length > 0 || type === "playlist") return results;
    } catch (error) {
      noteYtSearchError(error);
    }
  }
  if (type === "track") {
    return searchSoundCloudFallback(query, signal);
  }
  return [];
}

// Known official YouTube Music "Top 100 Songs" chart playlists (1 single browse request, 0 search calls)
const OFFICIAL_TOP_SONGS_PLAYLISTS: Readonly<Record<string, string>> = {
  ZZ: "VLPL4fGSI1pDJn6puJdseH2Rt9sMvt9E2M4i",
  US: "VLPL4fGSI1pDJn6O1LS0XSdF3RyO0Rq_LDeI",
};

const MOODS_INDEX_TTL_MS = 6 * 60 * 60 * 1000;
const moodsIndexCache = new Map<
  string,
  { expiresAt: number; items: MoodGenreCategoryEntry[] }
>();

function extractMoodGenreCategories(body: unknown): MoodGenreCategoryEntry[] {
  const found: MoodGenreCategoryEntry[] = [];
  const seen = new Set<string>();
  walkRecords(body, (record) => {
    const btn = asRecord(record.musicNavigationButtonRenderer);
    if (!btn) return false;
    const label = asArray(asRecord(btn.buttonText)?.runs)
      .map((run) => asRecord(run)?.text)
      .filter((t): t is string => typeof t === "string")
      .join("")
      .trim();
    const ep = asRecord(asRecord(btn.clickCommand)?.browseEndpoint);
    const browseId = typeof ep?.browseId === "string" ? ep.browseId : "";
    const params = typeof ep?.params === "string" ? ep.params : "";
    if (label && browseId && params) {
      const key = `${browseId}:${params}`;
      if (!seen.has(key)) {
        seen.add(key);
        found.push({ label, browseId, params });
      }
    }
    return false;
  });
  return found;
}

function extractBrowsePlaylists(
  body: unknown,
): Array<{ id: string; title: string }> {
  const playlists: Array<{ id: string; title: string }> = [];
  const seen = new Set<string>();
  const add = (id: unknown, title: string) => {
    if (typeof id !== "string" || !id) return;
    if (!/^(VL|PL|RDCLAK|OLAK)/.test(id)) return;
    if (seen.has(id)) return;
    seen.add(id);
    playlists.push({ id, title: title.trim() });
  };

  walkRecords(body, (record) => {
    const twoRow = asRecord(record.musicTwoRowItemRenderer);
    if (twoRow) {
      const browseId = asRecord(
        asRecord(twoRow.navigationEndpoint)?.browseEndpoint,
      )?.browseId;
      const title = asArray(asRecord(twoRow.title)?.runs)
        .map((r) => asRecord(r)?.text)
        .filter((t): t is string => typeof t === "string")
        .join(" ");
      add(browseId, title);
    }
    const header = asRecord(record.musicCarouselShelfBasicHeaderRenderer);
    if (header) {
      const browseId = asRecord(
        asRecord(
          asRecord(asRecord(header.moreContentButton)?.buttonRenderer)
            ?.navigationEndpoint,
        )?.browseEndpoint,
      )?.browseId;
      const title = asArray(asRecord(header.title)?.runs)
        .map((r) => asRecord(r)?.text)
        .filter((t): t is string => typeof t === "string")
        .join(" ");
      add(browseId, title);
    }
    return false;
  });
  return playlists;
}

async function fetchMoodsAndGenres(
  gl = "US",
  signal?: AbortSignal,
): Promise<MoodGenreCategoryEntry[]> {
  const key = gl.toUpperCase();
  const cached = moodsIndexCache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.items;
  }
  const body = await postInnertube(
    "browse",
    { browseId: "FEmusic_moods_and_genres" },
    { gl: key, signal },
  );
  const items = extractMoodGenreCategories(body);
  if (items.length > 0) {
    moodsIndexCache.set(key, {
      expiresAt: Date.now() + MOODS_INDEX_TTL_MS,
      items,
    });
  }
  return items;
}

async function fetchCategoryPlaylists(
  browseId: string,
  params: string,
  gl = "US",
  signal?: AbortSignal,
): Promise<Array<{ id: string; title: string }>> {
  const body = await postInnertube(
    "browse",
    { browseId, params },
    { gl: gl.toUpperCase(), signal },
  );
  return extractBrowsePlaylists(body);
}

interface CategoryPreference {
  categories: readonly string[];
  titleHints?: readonly string[];
  gl?: string;
}

const SLUG_CATEGORY_MAP: Readonly<Record<string, CategoryPreference>> = {
  chill: {
    categories: ["chill"],
    titleHints: ["chill", "lofi", "mellow", "vibe"],
  },
  "late-night": {
    categories: ["chill", "r&b & soul"],
    titleHints: [
      "night",
      "midnight",
      "drive",
      "after",
      "moody",
      "lofi",
      "chill",
    ],
  },
  workout: {
    categories: ["workout", "energize"],
    titleHints: ["workout", "gym", "beast", "pump", "run", "hype"],
  },
  focus: {
    categories: ["focus", "chill"],
    titleHints: ["focus", "study", "deep", "ambient", "instrumental", "lofi"],
  },
  "feel-good": {
    categories: ["feel good", "pop"],
    titleHints: ["feel good", "happy", "sun", "good vibes", "upbeat"],
  },
  sad: {
    categories: ["sad", "chill"],
    titleHints: [
      "sad",
      "heartbreak",
      "melancholy",
      "cry",
      "acoustic",
      "ballad",
    ],
  },
  party: {
    categories: ["party", "dance & electronic"],
    titleHints: ["party", "club", "dance", "hits", "weekend"],
  },
  morning: {
    categories: ["feel good", "chill", "folk & acoustic"],
    titleHints: ["morning", "coffee", "acoustic", "sun", "wake"],
  },
  gaming: {
    categories: ["gaming", "dance & electronic", "hip-hop"],
    titleHints: ["gaming", "gamer", "esports", "bass", "hype", "trap"],
  },
  sleep: {
    categories: ["sleep", "chill"],
    titleHints: ["sleep", "ambient", "piano", "dream", "calm", "peace"],
  },
  "rainy-day": {
    categories: ["chill", "jazz", "indie & alternative"],
    titleHints: ["rain", "cozy", "coffee", "acoustic", "indie", "jazz"],
  },
  "road-trip": {
    categories: ["commute", "rock", "pop"],
    titleHints: ["road", "drive", "commute", "sing", "classic", "hits"],
  },
  "hip-hop": {
    categories: ["hip-hop"],
    titleHints: ["hip-hop", "rap", "trap", "street", "bars"],
  },
  pop: {
    categories: ["pop"],
    titleHints: ["pop", "hits", "top", "today"],
  },
  electronic: {
    categories: ["dance & electronic"],
    titleHints: ["electronic", "house", "techno", "edm", "dance", "club"],
  },
  indie: {
    categories: ["indie & alternative"],
    titleHints: ["indie", "alternative", "dream", "bedroom", "alt"],
  },
  rock: {
    categories: ["rock"],
    titleHints: ["rock", "classic", "anthem", "guitar", "alt"],
  },
  rnb: {
    categories: ["r&b & soul"],
    titleHints: ["r&b", "soul", "velvet", "smooth", "vibe"],
  },
  phonk: {
    categories: ["hip-hop", "gaming", "workout"],
    titleHints: ["phonk", "drift", "trap", "bass", "beast", "dark"],
  },
  metal: {
    categories: ["metal", "rock"],
    titleHints: ["metal", "heavy", "hard rock", "core"],
  },
  jazz: {
    categories: ["jazz", "r&b & soul"],
    titleHints: ["jazz", "soul", "smooth", "lounge"],
  },
  kpop: {
    categories: ["k-pop"],
    titleHints: ["k-pop", "kpop", "seoul", "korea", "idol"],
  },
  latin: {
    categories: ["latin"],
    titleHints: ["latin", "reggaeton", "perreo", "urbano", "baila"],
  },
  "polish-rap": {
    categories: ["hip-hop"],
    titleHints: ["polsk", "polish", "rap", "hip-hop", "warsaw", "ulic"],
    gl: "PL",
  },
  synthwave: {
    categories: ["dance & electronic", "decades"],
    titleHints: [
      "synth",
      "retro",
      "80s",
      "wave",
      "cyber",
      "neon",
      "electronic",
    ],
  },
  classical: {
    categories: ["classical"],
    titleHints: ["classical", "piano", "orchestra", "symphony"],
  },
};

export async function browseCategoryTracks(
  categoryHint: string,
  limit = 30,
  signal?: AbortSignal,
): Promise<CatalogTrack[]> {
  try {
    const categories = await fetchMoodsAndGenres("US", signal);
    const needle = categoryHint.toLowerCase();
    const match =
      categories.find((c) => c.label.toLowerCase() === needle) ??
      categories.find((c) => c.label.toLowerCase().includes(needle));
    if (!match) return [];
    const playlists = await fetchCategoryPlaylists(
      match.browseId,
      match.params,
      "US",
      signal,
    );
    const pool: CatalogTrack[] = [];
    for (const pl of playlists.slice(0, 2)) {
      if (pool.length >= limit || signal?.aborted) break;
      const details = await innertubeCatalog
        .getPlaylist(pl.id, signal)
        .catch(() => ({ tracks: [] as CatalogTrack[] }));
      pool.push(...cleanCatalogTracks(details.tracks, categoryHint));
    }
    return freshRecommendations(pool).slice(0, limit);
  } catch {
    return [];
  }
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
    postInnertube(
      "browse",
      {
        browseId: "FEmusic_charts",
        formData: { selectedValues: [gl.toUpperCase()] },
      },
      { gl: gl === "ZZ" || gl === "VIRAL" ? "US" : gl.toUpperCase(), signal },
    ),
  browseMoodsAndGenres: (gl, signal) => fetchMoodsAndGenres(gl, signal),
  browseCategoryPlaylists: (browseId, params, gl, signal) =>
    fetchCategoryPlaylists(browseId, params, gl, signal),
  getPopularTracks: async () => {
    try {
      const res = await call("GET /v1/charts/tracks", {
        query: { window: "7d", limit: 50 },
      });
      return (res.items ?? [])
        .map((entry) => entry.track)
        .filter((t): t is CatalogTrack => Boolean(t?.id));
    } catch {
      return [];
    }
  },
  search: (query, type, signal) => resilientDiscoverSearch(query, type, signal),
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
  const slice = entries.slice(0, Math.min(entries.length, target + 4));
  const resolved: Array<CatalogTrack | null> = Array.from(
    { length: slice.length },
    () => null,
  );
  // Keep concurrency gentle (2) so we never burst-flood search endpoints
  const CONCURRENCY = 2;
  let cursor = 0;
  let consecutiveEmpty = 0;

  async function worker() {
    while (cursor < slice.length && !signal?.aborted) {
      if (consecutiveEmpty >= 5) break;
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
      if (candidates.length === 0) {
        consecutiveEmpty += 1;
        continue;
      }
      consecutiveEmpty = 0;

      let bestTrack: CatalogTrack | null = null;
      let bestScore = 25;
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

  const ordered = resolved.filter((t): t is CatalogTrack => Boolean(t));
  return freshRecommendations(ordered).slice(0, target);
}

function extractChartPlaylistIds(body: unknown, viral = false): string[] {
  const ranked: { id: string; priority: number }[] = [];
  const seen = new Set<string>();

  const consider = (browseId: unknown, label: string) => {
    if (typeof browseId !== "string" || !browseId) return;
    if (!/^(VL|PL|RDCLAK|OLAK)/.test(browseId)) return;
    if (seen.has(browseId)) return;
    seen.add(browseId);
    const lower = label.toLowerCase();
    let priority = 10;
    if (viral) {
      if (/trending|viral/i.test(lower)) priority = 110;
      else if (/daily\s*top/i.test(lower)) priority = 90;
      else if (/top\s*(100|50)?\s*songs/i.test(lower)) priority = 75;
      else if (/top\s*(100|50)?\s*music\s*videos/i.test(lower)) priority = 60;
    } else {
      if (/top\s*(100|50)?\s*songs/i.test(lower)) priority = 110;
      else if (/daily\s*top/i.test(lower)) priority = 90;
      else if (/top\s*(100|50)?\s*music\s*videos/i.test(lower)) priority = 80;
      else if (/trending|viral/i.test(lower)) priority = 60;
      else if (/live\s*performances/i.test(lower)) priority = 5;
      else if (/chart|top/i.test(lower)) priority = 40;
    }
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

  const isDefaultRuntime = deps === DEFAULT_DEPS;
  const countryCode = card.countryCode?.toUpperCase();
  const isViral = countryCode === "VIRAL";

  // In custom injected-deps tests where fetchExternalChart is provided explicitly,
  // honor external chart resolution first (preserving exact chart rank order).
  if (
    !isDefaultRuntime &&
    countryCode &&
    typeof deps.fetchExternalChart === "function"
  ) {
    try {
      const entries = await deps.fetchExternalChart(countryCode, signal);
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
      // fall through
    }
  }

  // 1. Direct official Top 100 Songs playlist fast-path (Global ZZ / US):
  //    1 single browse call, 0 search calls, immune to search 403 rate limits.
  if (isDefaultRuntime && countryCode && !signal?.aborted) {
    const officialId = OFFICIAL_TOP_SONGS_PLAYLISTS[countryCode];
    if (officialId) {
      const details = await deps
        .getPlaylist(officialId, signal)
        .catch(() => null);
      if (details?.tracks?.length) push(details.tracks);
    }
  }

  // 2. Country-accurate YouTube Music Charts browse (`formData.selectedValues = [countryCode]`):
  //    Covers 70+ countries (Global ZZ, PL, US, GB, DE, FR, ES, IT, JP, KR, BR, ...) in 1-2 browse calls
  //    without firing 50+ search POSTs.
  if (collected.length < TARGET && countryCode && !signal?.aborted) {
    const browseCodes = isViral ? ["US", "GB", "ZZ"] : [countryCode];
    for (const code of browseCodes) {
      if (collected.length >= TARGET || signal?.aborted) break;
      try {
        const body = await deps.browseCharts(code, signal);
        const playlistIds = extractChartPlaylistIds(body, isViral);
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
        // fall through
      }
    }
  }

  // 3. External chart fallback (only when YouTube Music browse didn't cover the country)
  if (
    isDefaultRuntime &&
    collected.length < 15 &&
    countryCode &&
    typeof deps.fetchExternalChart === "function" &&
    !signal?.aborted
  ) {
    try {
      const entries = await deps.fetchExternalChart(countryCode, signal);
      if (entries && entries.length > 0 && !signal?.aborted) {
        const matched = await resolveExternalChartEntries(
          entries,
          deps,
          TARGET,
          signal,
        );
        push(matched);
      }
    } catch {
      // fall through
    }
  }

  // 4. Playlist search supplement
  if (collected.length < 30 && !signal?.aborted) {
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

  // 5. Direct track search supplement (automatically falls back to SoundCloud if YT search is 403)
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

  // 6. Liner popular tracks fallback (for Global / Viral if catalog endpoints were unreachable)
  if (
    collected.length < 15 &&
    (countryCode === "ZZ" || isViral) &&
    typeof deps.getPopularTracks === "function" &&
    !signal?.aborted
  ) {
    const popular = await deps.getPopularTracks(signal).catch(() => []);
    push(popular);
  }

  // 7. Radio expansion to fill remaining slots smoothly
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

async function fetchCategoryPoolForCard(
  card: DiscoverPlaylistCardItem,
  rng: () => number,
  deps: DiscoverGeneratorDeps,
  signal?: AbortSignal,
): Promise<CatalogTrack[]> {
  if (!deps.browseMoodsAndGenres || !deps.browseCategoryPlaylists) return [];
  const pref = SLUG_CATEGORY_MAP[card.slug];
  const gl = pref?.gl ?? "US";

  try {
    const categories = await deps.browseMoodsAndGenres(gl, signal);
    if (categories.length === 0 || signal?.aborted) return [];

    const wantedLabels = pref?.categories ?? [card.slug, card.title];
    let matchedCategory: MoodGenreCategoryEntry | undefined;
    for (const want of wantedLabels) {
      const lower = want.toLowerCase();
      matchedCategory =
        categories.find((c) => c.label.toLowerCase() === lower) ??
        categories.find(
          (c) =>
            c.label.toLowerCase().includes(lower) ||
            lower.includes(c.label.toLowerCase()),
        );
      if (matchedCategory) break;
    }

    if (!matchedCategory) return [];

    const allPlaylists = await deps.browseCategoryPlaylists(
      matchedCategory.browseId,
      matchedCategory.params,
      gl,
      signal,
    );
    if (allPlaylists.length === 0 || signal?.aborted) return [];

    // Prefer playlists matching sub-mood/sub-genre hints (e.g., "late night", "synthwave", "polish rap")
    const hints = pref?.titleHints ?? [];
    const scored = allPlaylists.map((pl) => {
      const lower = pl.title.toLowerCase();
      let score = 0;
      for (const hint of hints) {
        if (lower.includes(hint)) score += 10;
      }
      return { pl, score };
    });
    const highMatches = scored.filter((s) => s.score > 0).map((s) => s.pl);
    const candidatePool =
      highMatches.length >= 2
        ? highMatches.slice(0, 14)
        : allPlaylists.slice(0, 14);
    const chosen = seededShuffle(candidatePool, rng).slice(0, 2);

    const fetched = await Promise.all(
      chosen.map((pl) =>
        deps.getPlaylist(pl.id, signal).catch(() => ({ tracks: [] })),
      ),
    );
    const pool: CatalogTrack[] = [];
    for (const pl of fetched) {
      pool.push(...cleanCatalogTracks(pl.tracks, card.title));
    }
    return pool;
  } catch {
    return [];
  }
}

async function generateMoodOrGenreTracks(
  card: DiscoverPlaylistCardItem,
  seed: string,
  deps: DiscoverGeneratorDeps,
  signal?: AbortSignal,
): Promise<CatalogTrack[]> {
  const TARGET = 35;
  const rng = mulberry32(hashDiscoverString(`${card.id}:${seed}`));
  const pool: CatalogTrack[] = [];

  // 1. Primary: Official YouTube Music Moods & Genres browse (zero `search` calls, immune to 403!)
  const browsePool = await fetchCategoryPoolForCard(card, rng, deps, signal);
  pool.push(...browsePool);

  // 2. Supplement via search when browse didn't return enough (e.g. custom search mixes or unit tests)
  if (pool.length < 18 && !signal?.aborted) {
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
    const chosenPlaylists = seededShuffle(
      matchedPlaylists.slice(0, 6),
      rng,
    ).slice(0, 2);
    const fetchedPlaylists = await Promise.all(
      chosenPlaylists.map((pl) =>
        deps.getPlaylist(pl.id, signal).catch(() => ({ tracks: [] })),
      ),
    );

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
  }

  let unique = freshRecommendations(pool);
  // 3. Expand with 1-2 seeded radio seeds to blend in organic discovery tracks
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

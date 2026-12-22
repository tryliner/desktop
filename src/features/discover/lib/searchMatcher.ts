import {
  COUNTRY_CHARTS,
  GENRE_MIXES,
  MOOD_MIXES,
  buildCustomMixCard,
  chartToCard,
  curatedToCard,
  getFeaturedChartCards,
  type CountryChartEntry,
  type CuratedMixSpec,
  type DiscoverPlaylistCardItem,
} from "../data/catalog";

const CHART_INTENT_RE =
  /\b(top\s*50|top\s*100|top\s*hits|top\s*songs|viral\s*50|charts?|hot\s*50|hot\s*100|billboard)\b/i;

const MOOD_OR_PLAYLIST_INTENT_WORDS = new Set([
  "mood",
  "vibe",
  "vibes",
  "mix",
  "playlist",
  "radio",
  "music",
  "beats",
  "songs",
  "tracks",
  "hits",
  "chill",
  "sad",
  "happy",
  "angry",
  "calm",
  "dark",
  "dreamy",
  "melancholy",
  "emotional",
  "nostalgic",
  "romantic",
  "love",
  "heartbreak",
  "lonely",
  "cozy",
  "peaceful",
  "relax",
  "relaxing",
  "mellow",
  "upbeat",
  "hype",
  "energetic",
  "energy",
  "aggressive",
  "epic",
  "intense",
  "workout",
  "gym",
  "running",
  "study",
  "studying",
  "focus",
  "coding",
  "sleep",
  "sleeping",
  "party",
  "club",
  "dance",
  "driving",
  "drive",
  "night",
  "midnight",
  "morning",
  "coffee",
  "rain",
  "rainy",
  "summer",
  "winter",
  "autumn",
  "gaming",
  "lofi",
  "lo-fi",
  "ambient",
  "acoustic",
  "instrumental",
  "piano",
  "guitar",
  "synth",
  "synthwave",
  "vaporwave",
  "phonk",
  "rap",
  "hiphop",
  "hip-hop",
  "trap",
  "pop",
  "rock",
  "metal",
  "metalcore",
  "punk",
  "grunge",
  "indie",
  "alternative",
  "shoegaze",
  "jazz",
  "blues",
  "soul",
  "funk",
  "disco",
  "rnb",
  "r&b",
  "edm",
  "house",
  "techno",
  "trance",
  "dubstep",
  "dnb",
  "electronic",
  "reggaeton",
  "latin",
  "kpop",
  "k-pop",
  "anime",
  "classical",
  "country",
  "folk",
  "reggae",
  "afrobeats",
  "drill",
  "70s",
  "80s",
  "90s",
  "2000s",
  "2010s",
  "throwback",
  "oldies",
  "classics",
  "cyberpunk",
]);

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s&-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function containsPhrase(haystack: string, needle: string): boolean {
  const cleanNeedle = normalize(needle);
  if (!cleanNeedle) return false;
  return new RegExp(`(?:^|\\s)${escapeRegExp(cleanNeedle)}(?:$|\\s)`).test(
    haystack,
  );
}

function matchCountriesInQuery(normalizedQuery: string): CountryChartEntry[] {
  const matches: { entry: CountryChartEntry; score: number }[] = [];
  for (const entry of COUNTRY_CHARTS) {
    let best = 0;
    for (const alias of entry.aliases) {
      const cleanAlias = normalize(alias);
      if (!cleanAlias) continue;
      if (normalizedQuery === cleanAlias) {
        best = Math.max(best, 100 + cleanAlias.length);
      } else if (containsPhrase(normalizedQuery, cleanAlias)) {
        // avoid 2-letter codes like "in", "no", "id", "it", "be", "at" matching normal English words
        if (cleanAlias.length <= 2 && !CHART_INTENT_RE.test(normalizedQuery)) {
          continue;
        }
        best = Math.max(best, 50 + cleanAlias.length);
      }
    }
    if (best > 0) matches.push({ entry, score: best });
  }
  matches.sort((a, b) => b.score - a.score);
  return matches.map((m) => m.entry);
}

function matchCuratedSpecs(
  normalizedQuery: string,
  specs: readonly CuratedMixSpec[],
): { spec: CuratedMixSpec; exact: boolean; score: number }[] {
  const hits: { spec: CuratedMixSpec; exact: boolean; score: number }[] = [];
  for (const spec of specs) {
    const cleanTitle = normalize(spec.title);
    let score = 0;
    let exact = false;
    if (normalizedQuery === cleanTitle || normalizedQuery === spec.slug) {
      score = 200;
      exact = true;
    }
    for (const kw of spec.keywords) {
      const cleanKw = normalize(kw);
      if (!cleanKw) continue;
      if (normalizedQuery === cleanKw) {
        score = Math.max(score, 180 + cleanKw.length);
        exact = true;
      } else if (containsPhrase(normalizedQuery, cleanKw)) {
        score = Math.max(score, 60 + cleanKw.length);
      }
    }
    if (score > 0) hits.push({ spec, exact, score });
  }
  hits.sort((a, b) => b.score - a.score);
  return hits;
}

export interface SearchDiscoverMatches {
  cards: DiscoverPlaylistCardItem[];
  customMix: DiscoverPlaylistCardItem | null;
}

export function matchDiscoverForQuery(
  rawQuery: string,
  locale?: string,
  seed?: string,
): SearchDiscoverMatches {
  const trimmed = rawQuery.trim();
  if (trimmed.length < 2) return { cards: [], customMix: null };

  const norm = normalize(trimmed);
  const tokens = norm.split(" ").filter(Boolean);
  const cards: DiscoverPlaylistCardItem[] = [];
  const seenIds = new Set<string>();
  const addCard = (card: DiscoverPlaylistCardItem) => {
    if (seenIds.has(card.id)) return;
    seenIds.add(card.id);
    cards.push(card);
  };

  // 1. Detect Top 50 / Charts intent (e.g. "top 50 poland", "top 50 usa", "viral 50", "charts")
  const hasChartIntent = CHART_INTENT_RE.test(norm);
  const matchedCountries = matchCountriesInQuery(norm);

  if (hasChartIntent) {
    if (matchedCountries.length > 0) {
      for (const country of matchedCountries.slice(0, 3)) {
        addCard(chartToCard(country));
      }
    } else {
      for (const chart of getFeaturedChartCards(locale).slice(0, 4)) {
        addCard(chart);
      }
    }
  } else if (
    matchedCountries.length > 0 &&
    /\b(top|viral|chart|hits|popular)\b/i.test(norm)
  ) {
    addCard(chartToCard(matchedCountries[0]));
  }

  // 2. Match curated moods and genres
  const moodHits = matchCuratedSpecs(norm, MOOD_MIXES);
  const genreHits = matchCuratedSpecs(norm, GENRE_MIXES);
  const combinedCurated = [
    ...moodHits.map((hit) => ({ ...hit, kind: "mood" as const })),
    ...genreHits.map((hit) => ({ ...hit, kind: "genre" as const })),
  ].sort((a, b) => b.score - a.score);

  const hasExactCurated = combinedCurated.some((hit) => hit.exact);
  for (const hit of combinedCurated.slice(0, 2)) {
    addCard(curatedToCard(hit.kind, hit.spec, seed));
  }

  // 3. Decide whether this query merits an instant random mood/vibe mix card
  const hasMoodOrGenreToken = tokens.some((token) =>
    MOOD_OR_PLAYLIST_INTENT_WORDS.has(token),
  );
  const isCompoundOrCustomMood =
    !hasChartIntent &&
    !hasExactCurated &&
    (hasMoodOrGenreToken || combinedCurated.length > 0);

  if (isCompoundOrCustomMood) {
    const customCard = buildCustomMixCard(trimmed, seed);
    // Put custom compound mood mix (e.g. "Sad Late Night Mix", "Rainy Jazz Mix") first
    if (!seenIds.has(customCard.id)) {
      seenIds.add(customCard.id);
      cards.unshift(customCard);
    }
  }

  // Always offer an on-demand random mix builder for the Playlists filter tab
  const customMix =
    !hasChartIntent && trimmed.length >= 2
      ? buildCustomMixCard(trimmed, seed)
      : null;

  return {
    cards: cards.slice(0, 3),
    customMix,
  };
}

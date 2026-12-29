export interface ChartTrackEntry {
  rank: number;
  title: string;
  artist: string;
  artists: string[];
  source: string;
}

export interface CountryChartResult {
  countryCode: string;
  source: string;
  fetchedAt: string;
  entries: ChartTrackEntry[];
}

const VALID_CHART_CODE_RE = /^(ZZ|VIRAL|[A-Z]{2})$/;
const CHART_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const KWORB_MAX_AGE_DAYS = 30;
const FETCH_TIMEOUT_MS = 8_000;
const DEFAULT_LIMIT = 50;

const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

interface CacheRecord {
  expiresAt: number;
  result: CountryChartResult;
}

const chartCache = new Map<string, CacheRecord>();

export function clearCountryChartCache(): void {
  chartCache.clear();
}

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex: string) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_m, dec: string) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/\s+/g, " ")
    .trim();
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, " "));
}

export function extractKworbChartDate(html: string): Date | null {
  const titleMatch =
    html.match(/class=["']pagetitle["'][^>]*>([^<]+)/i) ??
    html.match(/<title>([^<]+)<\/title>/i);
  const haystack = titleMatch?.[1] ?? html.slice(0, 2000);
  const dateMatch = haystack.match(/\b(\d{4})\/(\d{2})\/(\d{2})\b/);
  if (!dateMatch) return null;
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return new Date(Date.UTC(year, month - 1, day));
}

export function isKworbHtmlFresh(
  html: string,
  nowMs: number = Date.now(),
  maxAgeDays: number = KWORB_MAX_AGE_DAYS,
): boolean {
  const date = extractKworbChartDate(html);
  if (!date) return true;
  const ageMs = nowMs - date.getTime();
  return ageMs <= maxAgeDays * 86_400_000;
}

interface ParsedKworbRow {
  rank: number;
  movementRaw: string;
  artist: string;
  artists: string[];
  title: string;
}

function parseKworbRows(html: string): ParsedKworbRow[] {
  const tbodyStart = html.indexOf("<tbody>");
  if (tbodyStart < 0) return [];
  const tbodyEnd = html.indexOf("</tbody>", tbodyStart);
  const body =
    tbodyEnd > tbodyStart
      ? html.slice(tbodyStart, tbodyEnd)
      : html.slice(tbodyStart);

  const rows: ParsedKworbRow[] = [];
  const trRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let trMatch: RegExpExecArray | null;

  while ((trMatch = trRegex.exec(body)) !== null) {
    const trHtml = trMatch[1];
    const tds: string[] = [];
    const tdRegex = /<td\b[^>]*>([\s\S]*?)<\/td>/gi;
    let tdMatch: RegExpExecArray | null;
    while ((tdMatch = tdRegex.exec(trHtml)) !== null) {
      tds.push(tdMatch[1]);
    }
    if (tds.length < 3) continue;

    const rank = Number.parseInt(stripTags(tds[0]), 10);
    if (!Number.isFinite(rank) || rank <= 0) continue;

    const movementRaw = stripTags(tds[1]).toUpperCase();
    const cellHtml = tds[2];

    const artistLinks: string[] = [];
    const artistRe =
      /<a\b[^>]*href=["'][^"']*\/artist\/[^"']*["'][^>]*>([\s\S]*?)<\/a>/gi;
    let aMatch: RegExpExecArray | null;
    while ((aMatch = artistRe.exec(cellHtml)) !== null) {
      const name = stripTags(aMatch[1]);
      if (name && !artistLinks.includes(name)) artistLinks.push(name);
    }

    const trackMatch = cellHtml.match(
      /<a\b[^>]*href=["'][^"']*\/track\/[^"']*["'][^>]*>([\s\S]*?)<\/a>/i,
    );
    let title = trackMatch ? stripTags(trackMatch[1]) : "";
    let primaryArtist = artistLinks[0] ?? "";

    // Fallback: parse plain "Artist - Title" if anchors differ
    if (!primaryArtist || !title) {
      const plain = stripTags(cellHtml);
      const sep = plain.indexOf(" - ");
      if (sep > 0) {
        if (!primaryArtist) primaryArtist = plain.slice(0, sep).trim();
        if (!title) {
          title = plain
            .slice(sep + 3)
            .replace(/\s*\(w\/\s*[^)]+\)\s*$/i, "")
            .trim();
        }
      }
    }

    if (!primaryArtist || !title) continue;
    rows.push({
      rank,
      movementRaw,
      artist: primaryArtist,
      artists: artistLinks.length > 0 ? artistLinks : [primaryArtist],
      title,
    });
  }

  return rows;
}

function scoreViralMomentum(row: ParsedKworbRow): number {
  const m = row.movementRaw;
  if (m === "NEW") return 1_000 - row.rank;
  if (m === "RE") return 700 - row.rank;
  const plus = m.match(/^\+(\d+)$/);
  if (plus) {
    const jump = Number.parseInt(plus[1], 10);
    return 400 + jump * 8 - row.rank * 0.4;
  }
  return -row.rank;
}

export function parseKworbSpotifyDailyHtml(
  html: string,
  options: { limit?: number; viralOnly?: boolean } = {},
): ChartTrackEntry[] {
  const limit = options.limit ?? DEFAULT_LIMIT;
  const rows = parseKworbRows(html);
  if (rows.length === 0) return [];

  if (options.viralOnly) {
    const moverRanks = new Set<number>();
    const movers = rows
      .filter((row) => {
        const isMover =
          row.movementRaw === "NEW" ||
          row.movementRaw === "RE" ||
          /^\+\d+$/.test(row.movementRaw);
        if (isMover) moverRanks.add(row.rank);
        return isMover;
      })
      .sort((a, b) => scoreViralMomentum(b) - scoreViralMomentum(a));

    const rest = rows.filter((row) => !moverRanks.has(row.rank));
    const chosen = [...movers, ...rest];
    return chosen.slice(0, limit).map((row, idx) => ({
      rank: idx + 1,
      title: row.title,
      artist: row.artist,
      artists: row.artists,
      source: "kworb-spotify-viral",
    }));
  }

  return rows.slice(0, limit).map((row) => ({
    rank: row.rank,
    title: row.title,
    artist: row.artist,
    artists: row.artists,
    source: "kworb-spotify-daily",
  }));
}

export function parseAppleMarketingToolsRss(
  json: unknown,
  limit: number = DEFAULT_LIMIT,
): ChartTrackEntry[] {
  if (!json || typeof json !== "object") return [];
  const feed = (json as { feed?: { results?: unknown } }).feed;
  if (!feed || !Array.isArray(feed.results)) return [];

  const entries: ChartTrackEntry[] = [];
  for (const raw of feed.results) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as { name?: unknown; artistName?: unknown };
    const title = typeof item.name === "string" ? item.name.trim() : "";
    const artist =
      typeof item.artistName === "string" ? item.artistName.trim() : "";
    if (!title || !artist) continue;
    entries.push({
      rank: entries.length + 1,
      title,
      artist,
      artists: artist
        .split(/\s*(?:,|&|feat\.|ft\.)\s*/i)
        .map((s) => s.trim())
        .filter(Boolean),
      source: "apple-music-rss",
    });
    if (entries.length >= limit) break;
  }
  return entries;
}

export function parseItunesRss(
  json: unknown,
  limit: number = DEFAULT_LIMIT,
): ChartTrackEntry[] {
  if (!json || typeof json !== "object") return [];
  const feed = (json as { feed?: { entry?: unknown } }).feed;
  if (!feed || !Array.isArray(feed.entry)) return [];

  const entries: ChartTrackEntry[] = [];
  for (const raw of feed.entry) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, { label?: unknown } | undefined>;
    const title =
      typeof item["im:name"]?.label === "string"
        ? item["im:name"].label.trim()
        : "";
    const artist =
      typeof item["im:artist"]?.label === "string"
        ? item["im:artist"].label.trim()
        : "";
    if (!title || !artist) continue;
    entries.push({
      rank: entries.length + 1,
      title,
      artist,
      artists: artist
        .split(/\s*(?:,|&|feat\.|ft\.)\s*/i)
        .map((s) => s.trim())
        .filter(Boolean),
      source: "itunes-rss",
    });
    if (entries.length >= limit) break;
  }
  return entries;
}

export function parseDeezerChart(
  json: unknown,
  limit: number = DEFAULT_LIMIT,
): ChartTrackEntry[] {
  if (!json || typeof json !== "object") return [];
  const data = (json as { data?: unknown }).data;
  if (!Array.isArray(data)) return [];

  const entries: ChartTrackEntry[] = [];
  for (const raw of data) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as {
      title?: unknown;
      title_short?: unknown;
      artist?: { name?: unknown };
    };
    const title =
      typeof item.title === "string" && item.title.trim()
        ? item.title.trim()
        : typeof item.title_short === "string"
          ? item.title_short.trim()
          : "";
    const artist =
      typeof item.artist?.name === "string" ? item.artist.name.trim() : "";
    if (!title || !artist) continue;
    entries.push({
      rank: entries.length + 1,
      title,
      artist,
      artists: [artist],
      source: "deezer-chart",
    });
    if (entries.length >= limit) break;
  }
  return entries;
}

async function fetchText(
  url: string,
  fetchImpl: typeof fetch,
): Promise<string | null> {
  try {
    const res = await fetchImpl(url, {
      headers: {
        "User-Agent": USER_AGENT,
        Accept: "text/html,application/json;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

async function fetchJson(
  url: string,
  fetchImpl: typeof fetch,
): Promise<unknown | null> {
  const text = await fetchText(url, fetchImpl);
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function todayKey(nowMs: number): string {
  const d = new Date(nowMs);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

export async function fetchCountryChart(
  rawCountryCode: string,
  options: {
    limit?: number;
    fetchImpl?: typeof fetch;
    nowMs?: number;
    bypassCache?: boolean;
  } = {},
): Promise<CountryChartResult | null> {
  const code = String(rawCountryCode || "")
    .trim()
    .toUpperCase();
  if (!VALID_CHART_CODE_RE.test(code)) return null;

  const limit = Math.max(1, Math.min(100, options.limit ?? DEFAULT_LIMIT));
  const nowMs = options.nowMs ?? Date.now();
  const cacheKey = `${code}:${limit}:${todayKey(nowMs)}`;

  if (!options.bypassCache) {
    const cached = chartCache.get(cacheKey);
    if (cached && cached.expiresAt > nowMs) {
      return cached.result;
    }
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const storeAndReturn = (
    entries: ChartTrackEntry[],
    source: string,
  ): CountryChartResult => {
    const result: CountryChartResult = {
      countryCode: code,
      source,
      fetchedAt: new Date(nowMs).toISOString(),
      entries: entries.slice(0, limit),
    };
    chartCache.set(cacheKey, {
      expiresAt: nowMs + CHART_CACHE_TTL_MS,
      result,
    });
    return result;
  };

  if (code === "ZZ" || code === "VIRAL") {
    const kworbHtml = await fetchText(
      "https://kworb.net/spotify/country/global_daily.html",
      fetchImpl,
    );
    if (kworbHtml && isKworbHtmlFresh(kworbHtml, nowMs)) {
      const entries = parseKworbSpotifyDailyHtml(kworbHtml, {
        limit,
        viralOnly: code === "VIRAL",
      });
      if (entries.length >= 15) {
        return storeAndReturn(
          entries,
          code === "VIRAL" ? "kworb-spotify-viral" : "kworb-spotify-daily",
        );
      }
    }

    const deezerJson = await fetchJson(
      `https://api.deezer.com/chart/0/tracks?limit=${limit}`,
      fetchImpl,
    );
    const deezerEntries = parseDeezerChart(deezerJson, limit);
    if (deezerEntries.length >= 10) {
      return storeAndReturn(deezerEntries, "deezer-chart");
    }

    return null;
  }

  const lower = code.toLowerCase();

  // 1. Primary: Kworb Spotify Daily country chart (accurate Spotify Top 50 for the requested country)
  const kworbHtml = await fetchText(
    `https://kworb.net/spotify/country/${lower}_daily.html`,
    fetchImpl,
  );
  if (kworbHtml && isKworbHtmlFresh(kworbHtml, nowMs)) {
    const entries = parseKworbSpotifyDailyHtml(kworbHtml, { limit });
    if (entries.length >= 15) {
      return storeAndReturn(entries, "kworb-spotify-daily");
    }
  }

  // 2. Fallback: Official Apple Music Marketing Tools RSS v2 (exact country storefront Top 50)
  const appleJson = await fetchJson(
    `https://rss.marketingtools.apple.com/api/v2/${lower}/music/most-played/${limit}/songs.json`,
    fetchImpl,
  );
  const appleEntries = parseAppleMarketingToolsRss(appleJson, limit);
  if (appleEntries.length >= 10) {
    return storeAndReturn(appleEntries, "apple-music-rss");
  }

  // 3. Secondary fallback: iTunes RSS Top Songs (broad country coverage, including regions without Spotify)
  const itunesJson = await fetchJson(
    `https://itunes.apple.com/${lower}/rss/topsongs/limit=${limit}/json`,
    fetchImpl,
  );
  const itunesEntries = parseItunesRss(itunesJson, limit);
  if (itunesEntries.length >= 10) {
    return storeAndReturn(itunesEntries, "itunes-rss");
  }

  return null;
}

const YTIMG_RE = /^https?:\/\/i\.ytimg\.com\//i;
const SQUARE_COVER_CACHE_LIMIT = 200;
export const squareCoverCache = new Map<string, string | null>();

export function needsSquareCoverLookup(url: string | undefined): boolean {
  return !url || YTIMG_RE.test(url);
}

export function normalizeDiscordCoverUrl(url: string): string {
  // Upgrade tiny googleusercontent thumbnails (e.g. w120-h120) to crisp 544x544 square art
  if (/googleusercontent\.com|ggpht\.com/i.test(url)) {
    if (/=w\d+-h\d+/.test(url)) {
      return url.replace(/=w\d+-h\d+(?:-[a-zA-Z0-9_-]+)*/, "=w544-h544-l90-rj");
    }
  }
  return url;
}

export function cacheSquareCover(trackId: string, url: string | null) {
  squareCoverCache.delete(trackId);
  squareCoverCache.set(trackId, url);
  if (squareCoverCache.size > SQUARE_COVER_CACHE_LIMIT) {
    const oldest = squareCoverCache.keys().next().value;
    if (oldest !== undefined) squareCoverCache.delete(oldest);
  }
}

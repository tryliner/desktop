import { YOUTUBE_THUMBNAIL_HOST } from "@/shared/youtube/playlist/youtubeUrl";

const COVER_PROXY_BASE = "https://covers.tryliner.fun";
const COVER_PROXY_SIZE = 1024;

const COVER_PROXY_HOSTS: ReadonlySet<string> = new Set([
  "i1.sndcdn.com",
  "i2.sndcdn.com",
  "i3.sndcdn.com",
  "i4.sndcdn.com",
  "img.sndcdn.com",
  "a1.sndcdn.com",
]);

const resolved = new Map<string, string | undefined>();
const inflight = new Map<string, Promise<string | undefined>>();

function isElectron(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.linerElectron?.signCoverUrl === "function"
  );
}

function base64UrlEncode(input: string): string {
  return btoa(input).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function sizeAgnosticUrl(rawUrl: string, host: string): string {
  if (
    host.endsWith(".sndcdn.com") ||
    host === "sndcdn.com" ||
    host === YOUTUBE_THUMBNAIL_HOST
  )
    return rawUrl;
  const eq = rawUrl.indexOf("=");
  return eq === -1 ? rawUrl : rawUrl.slice(0, eq);
}

export async function signCoverUrl(payload: string): Promise<string> {
  if (!isElectron()) return payload;
  try {
    const signature = await window.linerElectron!.signCoverUrl(payload);
    return signature ? `${payload}.${signature}` : payload;
  } catch {
    return payload;
  }
}

export function getCoverProxyUrl(
  token: string,
  size = COVER_PROXY_SIZE,
): string {
  return `${COVER_PROXY_BASE}/c/${token}?size=${size}`;
}

async function computeFallback(coverUrl: string): Promise<string | undefined> {
  let parsed: URL;
  try {
    parsed = new URL(coverUrl);
  } catch {
    return undefined;
  }
  if (parsed.protocol !== "https:" || !COVER_PROXY_HOSTS.has(parsed.hostname)) {
    return undefined;
  }
  const payload = base64UrlEncode(
    JSON.stringify({
      u: sizeAgnosticUrl(coverUrl, parsed.hostname),
      s: COVER_PROXY_SIZE,
    }),
  );
  const token = await signCoverUrl(payload);
  return getCoverProxyUrl(token, COVER_PROXY_SIZE);
}

export function prepareCoverFallback(
  coverUrl: string | undefined,
): Promise<string | undefined> {
  if (!coverUrl) return Promise.resolve(undefined);

  if (resolved.has(coverUrl)) return Promise.resolve(resolved.get(coverUrl));

  const existing = inflight.get(coverUrl);
  if (existing) return existing;

  const promise = computeFallback(coverUrl).then((result) => {
    resolved.set(coverUrl, result);
    inflight.delete(coverUrl);
    return result;
  });
  inflight.set(coverUrl, promise);
  return promise;
}

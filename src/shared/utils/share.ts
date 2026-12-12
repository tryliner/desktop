const PRODUCTION_SHARE_BASE_URL = "https://liner.wtf";

export function resolveShareBaseUrl(configured: string | undefined): string {
  const clean = configured?.trim().replace(/\/+$/, "");
  if (clean) return clean;
  return PRODUCTION_SHARE_BASE_URL;
}

export const SHARE_BASE_URL = resolveShareBaseUrl(
  import.meta.env.VITE_SHARE_BASE_URL as string | undefined,
);

export type ShareEntityType =
  "artist" | "album" | "playlist" | "track" | "profile";

const SHORT_PREFIXES: Record<ShareEntityType, string> = {
  profile: "u",
  artist: "a",
  album: "al",
  playlist: "p",
  track: "t",
};

export function buildRoomUrl(
  roomId: string,
  base: string = SHARE_BASE_URL,
): string {
  return `${base}/r/${encodeURIComponent(roomId)}`;
}

export function buildShareUrl(
  type: ShareEntityType,
  id: string,
  base: string = SHARE_BASE_URL,
): string {
  if (base === PRODUCTION_SHARE_BASE_URL) {
    return `${base}/${SHORT_PREFIXES[type]}/${encodeURIComponent(id)}`;
  }
  return `${base}/${type}?id=${encodeURIComponent(id)}`;
}

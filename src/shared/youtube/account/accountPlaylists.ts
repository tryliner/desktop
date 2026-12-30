import {
  getYoutubeSessionKey,
  isYoutubeSignedIn,
} from "../auth/youtubeAuthSession";
import {
  normalizeYoutubePlaylistId,
  type YoutubeAccountPlaylist,
} from "./accountPlaylistDiff";
import { browseTvTiles } from "./tvBrowse";
import { lineText, type TvTile } from "./tvTiles";

export type { YoutubeAccountPlaylist };

const PLAYLISTS_BROWSE_ID = "FEmusic_liked_playlists";
const MAX_PAGES = 20;

let accountPlaylistSessionKey: string | null = null;
const accountPlaylistIds = new Set(["LM"]);
const PERSONAL_SYSTEM_PLAYLIST_RE = /^(?:VL)?(?:LM|LL|WL|SE|SS)$/i;

function syncAccountPlaylistScope(): void {
  const current = getYoutubeSessionKey();
  if (current === accountPlaylistSessionKey) return;
  accountPlaylistSessionKey = current;
  accountPlaylistIds.clear();
  accountPlaylistIds.add("LM");
}

export function rememberAccountPlaylistIds(
  playlistIds: Iterable<string>,
): void {
  syncAccountPlaylistScope();
  for (const playlistId of playlistIds) {
    const normalized = normalizeYoutubePlaylistId(playlistId);
    if (normalized) accountPlaylistIds.add(normalized);
  }
}

export function isAccountPlaylistId(playlistId: string): boolean {
  syncAccountPlaylistScope();
  return accountPlaylistIds.has(normalizeYoutubePlaylistId(playlistId));
}

export function isPersonalYoutubeSystemPlaylist(playlistId: string): boolean {
  return PERSONAL_SYSTEM_PLAYLIST_RE.test(playlistId.trim());
}

function toPlaylist(tile: TvTile): YoutubeAccountPlaylist {
  const subtitle = lineText(tile, 0);
  return {
    id: tile.id,
    title: tile.title,
    ...(subtitle ? { subtitle } : {}),
    ...(tile.cover ? { thumbnailUrl: tile.cover.url } : {}),
  };
}

export async function fetchYoutubeAccountPlaylists(
  signal?: AbortSignal,
): Promise<YoutubeAccountPlaylist[]> {
  if (!isYoutubeSignedIn()) return [];
  const sessionKey = getYoutubeSessionKey();
  const { tiles } = await browseTvTiles(
    PLAYLISTS_BROWSE_ID,
    "playlist",
    MAX_PAGES,
    signal,
  );
  const playlists = tiles.map(toPlaylist);
  if (sessionKey && getYoutubeSessionKey() === sessionKey) {
    rememberAccountPlaylistIds(playlists.map((playlist) => playlist.id));
  }
  return playlists;
}

import { isYoutubeSignedIn } from "../auth/youtubeAuthSession";
import { browseTvTiles } from "./tvBrowse";
import { lineText, type TvTile } from "./tvTiles";

const PLAYLISTS_BROWSE_ID = "FEmusic_liked_playlists";
const MAX_PAGES = 20;

const accountPlaylistIds = new Set(["LM"]);
const PERSONAL_SYSTEM_PLAYLIST_RE = /^(?:VL)?(?:LM|LL|WL|SE|SS)$/i;

export function isAccountPlaylistId(playlistId: string): boolean {
  return accountPlaylistIds.has(playlistId.replace(/^VL/, ""));
}

/** True for account-scoped YouTube system playlists (`LM`, `SE`, `WL`, `LL`, `SS`) that cannot be shared or saved to Liner. */
export function isPersonalYoutubeSystemPlaylist(playlistId: string): boolean {
  return PERSONAL_SYSTEM_PLAYLIST_RE.test(playlistId.trim());
}

export interface YoutubeAccountPlaylist {
  id: string;
  title: string;
  subtitle?: string;
  thumbnailUrl?: string;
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
  const { tiles } = await browseTvTiles(
    PLAYLISTS_BROWSE_ID,
    "playlist",
    MAX_PAGES,
    signal,
  );
  const playlists = tiles.map(toPlaylist);
  for (const playlist of playlists) accountPlaylistIds.add(playlist.id);
  return playlists;
}

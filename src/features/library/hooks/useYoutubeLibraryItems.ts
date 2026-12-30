import { useEffect, useMemo, useState } from "react";
import {
  fetchYoutubeAccountPlaylists,
  getYoutubeSessionKey,
  haveYoutubePlaylistsChanged,
  isAlbumPlaylistId,
  onYoutubeAuthChanged,
  peekCachedYoutubePlaylists,
  readCachedYoutubePlaylists,
  rememberAccountPlaylistIds,
  useYoutubePreferences,
  writeCachedYoutubePlaylists,
  type YoutubeAccountPlaylist,
} from "@/shared/youtube";
import type { LibraryItemViewModel } from "../types";

interface LoadedPlaylists {
  session: string;
  playlists: YoutubeAccountPlaylist[];
}

const YOUTUBE_ORDER_ORIGIN = Date.UTC(2000, 0, 1);

let verifiedSession: string | null = null;

const currentSession = getYoutubeSessionKey;

function toLibraryItem(
  playlist: YoutubeAccountPlaylist,
  index: number,
): LibraryItemViewModel {
  const kind = isAlbumPlaylistId(playlist.id) ? "album" : "playlist";
  return {
    id: playlist.id,
    title: playlist.title,
    subtitle: playlist.subtitle ?? "YouTube Music",
    imageUrl: playlist.thumbnailUrl ?? "",
    kind,
    href: `/collection?type=${kind}&id=${encodeURIComponent(playlist.id)}`,
    addedAt: new Date(YOUTUBE_ORDER_ORIGIN - index).toISOString(),
    isOwned: false,
    source: "youtube",
  };
}

export function useYoutubeLibraryItems(): LibraryItemViewModel[] {
  const syncLibrary = useYoutubePreferences((state) => state.syncLibrary);
  const [session, setSession] = useState(currentSession);
  const [loaded, setLoaded] = useState<LoadedPlaylists | null>(() => {
    const initialSession = currentSession();
    if (!initialSession) return null;
    const mem = peekCachedYoutubePlaylists(initialSession);
    if (!mem) return null;
    rememberAccountPlaylistIds(mem.playlists.map((playlist) => playlist.id));
    return { session: initialSession, playlists: mem.playlists };
  });

  useEffect(
    () =>
      onYoutubeAuthChanged(() => {
        const next = currentSession();
        if (next !== verifiedSession) verifiedSession = null;
        setSession(next);
      }),
    [],
  );

  useEffect(() => {
    if (!session || !syncLibrary) return;
    const mem = peekCachedYoutubePlaylists(session);
    if (mem) {
      rememberAccountPlaylistIds(mem.playlists.map((playlist) => playlist.id));
      setLoaded({ session, playlists: mem.playlists });
      if (verifiedSession === session) return;
    }

    const controller = new AbortController();
    void (async () => {
      let baseline = mem?.playlists ?? null;
      if (!baseline) {
        const persisted = await readCachedYoutubePlaylists(session);
        if (controller.signal.aborted || currentSession() !== session) return;
        if (persisted) {
          baseline = persisted.playlists;
          rememberAccountPlaylistIds(
            persisted.playlists.map((playlist) => playlist.id),
          );
          setLoaded({ session, playlists: persisted.playlists });
        }
      }
      try {
        const fresh = await fetchYoutubeAccountPlaylists(controller.signal);
        if (controller.signal.aborted || currentSession() !== session) return;
        verifiedSession = session;
        if (!baseline || haveYoutubePlaylistsChanged(baseline, fresh)) {
          await writeCachedYoutubePlaylists(session, fresh);
          if (controller.signal.aborted || currentSession() !== session) return;
          setLoaded({ session, playlists: fresh });
        }
      } catch {}
    })();

    return () => controller.abort();
  }, [session, syncLibrary]);

  return useMemo(() => {
    if (!syncLibrary || !session || loaded?.session !== session) return [];
    return loaded.playlists.map(toLibraryItem);
  }, [loaded, session, syncLibrary]);
}

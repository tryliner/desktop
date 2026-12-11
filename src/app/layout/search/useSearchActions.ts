import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  collectionPath,
  collectionPreviewState,
} from "@/features/collection/lib/collectionPreview";
import { openRelease } from "@/features/collection/lib/openRelease";
import { requestOpenProfile } from "@/shared/utils/openProfile";
import { playerEngine } from "@/features/player";
import { useSearchHistoryStore } from "@/features/search";
import { useTranslation } from "@/languages";
import type { SearchFilterKey } from "./useGlobalSearch";

export function useSearchActions(
  activeFilter: SearchFilterKey,
  closeSearch: () => void,
) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const addHistoryItem = useSearchHistoryStore((state) => state.addItem);

  const handlePlayFromSearch = useCallback(
    (track: any) => {
      playerEngine.primeUserGesture();
      if (!track) {
        return;
      }
      const durationMs = track.durationMs ?? track.duration_ms;
      const durationStr = durationMs
        ? `${Math.floor(durationMs / 60000)}:${Math.floor(
            (durationMs % 60000) / 1000,
          )
            .toString()
            .padStart(2, "0")}`
        : "";
      addHistoryItem({
        id: track.id,
        type: "track",
        title: track.title,
        subtitle: track.artists,
        coverUrl: track.coverUrl,
        explicit: track.explicit,
        duration: durationStr,
        durationMs,
        itemData: track,
      });
      void playerEngine.playTrack(
        track,
        [track],
        `${track.title} Radio`,
        track.coverUrl,
      );
    },
    [addHistoryItem],
  );

  const handleNavigateItem = useCallback(
    (it: any) => {
      closeSearch();
      if (
        it._type === "profile" ||
        it.type === "profile" ||
        activeFilter === "users"
      ) {
        const ref = it.username || it.id;
        if (!ref) return;
        addHistoryItem({
          id: it.id,
          type: "profile",
          title:
            it.title ||
            it.displayName ||
            (it.username ? `@${it.username}` : ""),
          subtitle: it.username ? `@${it.username}` : t("common.users"),
          coverUrl: it.coverUrl,
          itemData: it,
        });
        requestOpenProfile(ref);
      } else if (
        it._type === "artist" ||
        it.followers !== undefined ||
        activeFilter === "artists"
      ) {
        addHistoryItem({
          id: it.id,
          type: "artist",
          title: it.name || it.title,
          subtitle: t("common.artists"),
          coverUrl: it.coverUrl,
          itemData: it,
        });
        navigate(`/artist?id=${encodeURIComponent(it.id)}`);
      } else if (
        it._type === "playlist" ||
        it.owner !== undefined ||
        activeFilter === "playlists"
      ) {
        addHistoryItem({
          id: it.id,
          type: "playlist",
          title: it.name || it.title,
          subtitle: it.author || it.owner || t("common.playlists"),
          coverUrl: it.coverUrl,
          itemData: it,
        });
        if (it.isLinerPlaylist) {
          navigate(`/library/playlist?id=${encodeURIComponent(it.id)}`);
          return;
        }
        navigate(collectionPath("playlist", it.id), {
          state: collectionPreviewState({
            coverUrl: it.coverUrl,
            title: it.name || it.title,
            subtitle: it.author || it.owner,
          }),
        });
      } else if (
        it._type === "album" ||
        it.totalTracks !== undefined ||
        it.total_tracks !== undefined ||
        activeFilter === "albums"
      ) {
        addHistoryItem({
          id: it.id,
          type: "album",
          title: it.name || it.title,
          subtitle: it.artists || it.artist || t("common.albums"),
          coverUrl: it.coverUrl,
          itemData: it,
        });
        const albumTracks = Number(it.totalTracks ?? it.total_tracks);
        void openRelease(
          it.id,
          () =>
            navigate(collectionPath("album", it.id), {
              state: collectionPreviewState({
                coverUrl: it.coverUrl,
                title: it.name || it.title,
                subtitle: it.artists || it.artist,
              }),
            }),
          {
            trackCount: albumTracks > 0 ? albumTracks : undefined,
            releaseType:
              it.albumType === "single" || it.album_type === "single"
                ? "single"
                : undefined,
          },
        );
      }
    },
    [activeFilter, closeSearch, navigate, addHistoryItem, t],
  );

  return { handlePlayFromSearch, handleNavigateItem };
}

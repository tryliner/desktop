import { useAuthStore } from "@/entities/session";
import { userDisplayName } from "@/entities/user";
import { usePlaylist, usePlaylistsList } from "@/entities/playlist";
import { useLikedTracks } from "@/shared/library/useLikedTracks";
import { useLikesCover } from "./library";
import { statusOf } from "@/shared/api/http/failureKind";
import type { Track } from "@/shared/types";
import { useTranslation } from "@/languages";
import type { PlaylistPreview, PlaylistViewData } from "./playlistViewData";

export function usePlaylistSource(id: string | null) {
  const { t } = useTranslation();
  const isLikesMode = id === "likes";
  const currentUser = useAuthStore((state) => state.user);
  const likesOwnerName = userDisplayName(currentUser);
  const decodedId = id ? decodeURIComponent(id) : null;

  const {
    data: playlistDetail,
    isLoading: playlistLoading,
    error: playlistError,
  } = usePlaylist(isLikesMode ? null : decodedId);

  const {
    data: likesData,
    isLoading: likesLoading,
    error: likesError,
  } = useLikedTracks(isLikesMode ? { limit: 1000, offset: 0 } : undefined);

  const loadFailed = isLikesMode
    ? likesError && likesData.tracks.length === 0
    : !playlistDetail &&
      playlistError !== undefined &&
      statusOf(playlistError) !== 404;

  const isLoading = isLikesMode ? likesLoading : playlistLoading;

  const viewData = ((): PlaylistViewData | null => {
    if (isLikesMode) {
      if (!likesData) return null;
      const tracks: Track[] = (likesData.tracks ?? []).map((track) => ({
        ...track,
        playCount: 0,
      }));
      return {
        title: t("playlist.liked_songs"),
        bio: "",
        countLabel: t("common.tracks", { count: tracks.length }),
        coverUrl: "",
        coverUrls: [],
        tracks,
        revision: 0,
      };
    }
    if (!playlistDetail) return null;
    const bio = playlistDetail.description?.trim() ?? "";
    return {
      title: playlistDetail.title || t("playlist.untitled_playlist"),
      bio,
      countLabel: t("common.tracks", { count: playlistDetail.trackCount }),
      coverUrl: playlistDetail.coverUrl || "",
      coverUrls:
        playlistDetail.coverUrls ??
        (playlistDetail.coverUrl ? [playlistDetail.coverUrl] : []),
      tracks: playlistDetail.tracks,
      durationMs: playlistDetail.durationMs,
      revision: playlistDetail.revision,
    };
  })();

  const likesCover = useLikesCover();
  const { data: playlistList } = usePlaylistsList();
  const summary = isLikesMode
    ? undefined
    : playlistList?.playlists?.find((playlist) => playlist.id === decodedId);

  const preview: PlaylistPreview | undefined = isLikesMode
    ? {
        title: t("playlist.liked_songs"),
        subtitle: likesOwnerName || undefined,
        coverUrls: [],
      }
    : summary
      ? {
          title: summary.title || t("playlist.untitled_playlist"),
          subtitle: summary.description?.trim() || undefined,
          coverUrls:
            summary.coverUrls?.length > 0
              ? summary.coverUrls
              : summary.coverUrl
                ? [summary.coverUrl]
                : [],
        }
      : undefined;

  return {
    isLikesMode,
    decodedId,
    currentUser,
    likesOwnerName,
    playlistDetail,
    playlistList,
    summary,
    viewData,
    preview,
    likesCover,
    loadFailed,
    isLoading,
  };
}

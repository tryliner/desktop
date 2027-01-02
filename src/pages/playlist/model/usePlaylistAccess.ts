import { useCallback } from "react";
import type { usePlaylist, usePlaylistsList } from "@/entities/playlist";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { useCopyPlaylist, usePlaylistCover } from "./library";
import { usePlaylistVisibility } from "@/entities/playlist";
import { useTranslation } from "@/languages";
import type { PlaylistViewData } from "./playlistViewData";

type PlaylistDetail = ReturnType<typeof usePlaylist>["data"];
type PlaylistList = ReturnType<typeof usePlaylistsList>["data"];
type PlaylistSummary = NonNullable<PlaylistList>["playlists"][number];

interface PlaylistAccessInput {
  decodedId: string | null;
  isLikesMode: boolean;
  currentUserId: string | undefined;
  playlistDetail: PlaylistDetail;
  playlistList: PlaylistList;
  summary: PlaylistSummary | undefined;
  viewData: PlaylistViewData | null;
}

export function usePlaylistAccess({
  decodedId,
  isLikesMode,
  currentUserId,
  playlistDetail,
  playlistList,
  summary,
  viewData,
}: PlaylistAccessInput) {
  const { t } = useTranslation();
  const isPublic = summary?.isPublic ?? playlistDetail?.isPublic ?? false;
  const { changeVisibility, sharePlaylist } = usePlaylistVisibility();

  const canEdit =
    !isLikesMode &&
    (playlistDetail
      ? playlistDetail.ownerId === currentUserId
      : Boolean(summary));
  const isVisitor = !isLikesMode && !canEdit && Boolean(playlistDetail);
  const cover = usePlaylistCover(canEdit ? decodedId : null);
  const hasCustomCover =
    summary?.customCover ?? playlistDetail?.customCover ?? false;
  const savedCopy = isVisitor
    ? playlistList?.playlists?.find(
        (playlist) => playlist.sourcePlaylistId === decodedId,
      )
    : undefined;
  const byline =
    isVisitor &&
    playlistDetail &&
    (!currentUserId || playlistDetail.author?.id !== currentUserId)
      ? (playlistDetail.author ?? playlistDetail.owner)
      : null;
  const navigate = useStableNavigate();
  const { copyPlaylist, isCopying } = useCopyPlaylist();
  const saveLabel = t(
    savedCopy ? "playlist.open_copy" : "common.save_to_library",
  );

  const handleSaveOrOpen = useCallback(() => {
    if (savedCopy) {
      navigate(`/library/playlist?id=${encodeURIComponent(savedCopy.id)}`);
    } else if (decodedId) {
      void copyPlaylist(decodedId);
    }
  }, [savedCopy, decodedId, navigate, copyPlaylist]);

  const handleShare = useCallback(() => {
    if (decodedId) {
      sharePlaylist(decodedId, isPublic, viewData?.title, viewData?.coverUrl);
    }
  }, [decodedId, isPublic, sharePlaylist, viewData?.title, viewData?.coverUrl]);

  return {
    isPublic,
    canEdit,
    isVisitor,
    cover,
    hasCustomCover,
    savedCopy,
    byline,
    isCopying,
    saveLabel,
    changeVisibility,
    handleSaveOrOpen,
    handleShare,
  };
}

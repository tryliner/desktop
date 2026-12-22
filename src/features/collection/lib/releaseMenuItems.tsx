import {
  AddLine,
  FolderCheckFill,
  NewFolderLine,
  OpenDoorLine,
  PlayFill,
  PlaylistFill,
  ShareForwardLine,
} from "@mingcute/react";
import { useModalStore, type AlbumDetail } from "@/features/library";
import { openShare } from "@/features/share";
import type { TFunction } from "@/languages";
import type { DropdownMenuItem } from "@/shared/ui";
import type { CollectionPageData } from "../hooks/useCollection";
import { collectionPreviewState } from "./collectionPreview";

export interface ReleaseActionTarget {
  id: string;
  title: string;
  coverUrl: string;
  artists?: string;
  subtitle?: string;
  releaseType?: "album" | "ep" | "single";
  year?: string;
  totalTracks?: number;
}

export interface ReleaseMenuActions {
  inLibrary: boolean;
  openRelease: () => void;
  playRelease: () => Promise<void>;
  queueRelease: () => Promise<void>;
  addReleaseToPlaylist: () => Promise<void>;
  toggleSaveToLibrary: () => void;
  shareRelease: () => void;
}

export function releasePreviewState(target: ReleaseActionTarget) {
  return collectionPreviewState({
    coverUrl: target.coverUrl,
    title: target.title,
    subtitle: target.artists || target.subtitle || target.year,
  });
}

export function toAlbumPlaylistDetail(
  target: ReleaseActionTarget,
  collection: CollectionPageData,
): AlbumDetail {
  const artists =
    target.artists ||
    collection.artists?.map((artist) => artist.name).join(", ") ||
    collection.author ||
    target.subtitle ||
    "";
  return {
    id: target.id,
    title: target.title || collection.title,
    artists,
    coverUrl: collection.coverUrl || target.coverUrl,
    trackIds: [...new Set(collection.tracks.map((track) => track.id))],
  };
}

export function openReleaseLibraryModal(
  target: ReleaseActionTarget,
  inLibrary: boolean,
) {
  const modal = useModalStore.getState();
  if (inLibrary) {
    modal.openRemoveFromLibrary({
      id: target.id,
      title: target.title,
      coverUrl: target.coverUrl,
      type: "album",
      isOwned: false,
    });
    return;
  }
  modal.openAddToLibrary({
    id: target.id,
    title: target.title,
    coverUrl: target.coverUrl,
    type: "album",
    subtitle: target.artists || target.subtitle,
    totalTracks: target.totalTracks,
  });
}

export function shareReleaseTarget(target: ReleaseActionTarget) {
  openShare({
    kind: "album",
    itemId: target.id,
    title: target.title,
    subtitle: target.artists || target.subtitle,
    artworkUrl: target.coverUrl,
  });
}

export function buildReleaseMenuItems(
  t: TFunction,
  actions: ReleaseMenuActions,
): DropdownMenuItem[] {
  return [
    {
      id: "open-release",
      label: t("artist.open_release"),
      icon: <OpenDoorLine size={15} />,
      onClick: actions.openRelease,
    },
    {
      id: "play-release",
      label: t("artist.play"),
      icon: <PlayFill size={15} />,
      onClick: () => void actions.playRelease(),
    },
    {
      id: "queue-release",
      label: t("common.add_to_queue"),
      icon: <AddLine size={15} />,
      onClick: () => void actions.queueRelease(),
    },
    {
      id: "add-release-to-playlist",
      label: t("common.add_album_to_playlist"),
      icon: <PlaylistFill size={15} />,
      onClick: () => void actions.addReleaseToPlaylist(),
    },
    {
      id: "toggle-library",
      label: actions.inLibrary
        ? t("common.remove_from_library")
        : t("common.save_to_library"),
      icon: actions.inLibrary ? (
        <FolderCheckFill size={15} />
      ) : (
        <NewFolderLine size={15} />
      ),
      onClick: actions.toggleSaveToLibrary,
    },
    {
      id: "share-release",
      label: t("common.share"),
      icon: <ShareForwardLine size={15} />,
      onClick: actions.shareRelease,
    },
  ];
}

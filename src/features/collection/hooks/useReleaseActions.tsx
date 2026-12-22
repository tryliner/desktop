import { useCallback, useMemo, useRef, useState } from "react";
import { useExternalItems, useModalStore } from "@/features/library";
import { playerEngine } from "@/features/player";
import { useTranslation } from "@/languages";
import { useStableNavigate } from "@/shared/hooks/useStableNavigate";
import { showToast, type DropdownMenuItem } from "@/shared/ui";
import { fetchCollection, type CollectionPageData } from "./useCollection";
import { collectionPath } from "../lib/collectionPreview";
import {
  buildReleaseMenuItems,
  openReleaseLibraryModal,
  releasePreviewState,
  shareReleaseTarget,
  toAlbumPlaylistDetail,
  type ReleaseActionTarget,
} from "../lib/releaseMenuItems";

export type { ReleaseActionTarget };
export type ReleaseBusyAction = "play" | "queue" | "playlist";

export function useReleaseActions(target: ReleaseActionTarget) {
  const { id, title, coverUrl, artists, subtitle, year, totalTracks } = target;
  const { t } = useTranslation();
  const navigate = useStableNavigate();
  const { data: savedAlbums } = useExternalItems("album");
  const busyRef = useRef(false);
  const [busyAction, setBusyAction] = useState<ReleaseBusyAction | null>(null);
  const inLibrary = savedAlbums.some((album) => album.id === id);

  const info = useMemo<ReleaseActionTarget>(
    () => ({ id, title, coverUrl, artists, subtitle, year, totalTracks }),
    [artists, coverUrl, id, subtitle, title, totalTracks, year],
  );

  const runWithCollection = useCallback(
    async (
      action: ReleaseBusyAction,
      onLoaded: (collection: CollectionPageData) => void,
    ) => {
      if (busyRef.current) return;
      busyRef.current = true;
      setBusyAction(action);
      try {
        const collection = await fetchCollection("album", id);
        if (collection.tracks.length === 0) {
          showToast(t("collection.not_found"), "error");
          return;
        }
        onLoaded(collection);
      } catch {
        showToast(t("collection.not_found"), "error");
      } finally {
        busyRef.current = false;
        setBusyAction(null);
      }
    },
    [id, t],
  );

  const openRelease = useCallback(
    () => navigate(collectionPath("album", id), releasePreviewState(info)),
    [id, info, navigate],
  );

  const playRelease = useCallback(
    () =>
      runWithCollection("play", (collection) => {
        playerEngine.clearQueue();
        void playerEngine.playTrack(
          collection.tracks[0],
          collection.tracks,
          `album:${id}`,
          collection.coverUrl || coverUrl,
        );
      }),
    [coverUrl, id, runWithCollection],
  );

  const queueRelease = useCallback(
    () =>
      runWithCollection("queue", (collection) => {
        for (const track of collection.tracks) playerEngine.addToQueue(track);
        showToast(t("collection.added_to_queue"), "checkmark", {
          description: `${title} (${collection.tracks.length})`,
        });
      }),
    [runWithCollection, t, title],
  );

  const addReleaseToPlaylist = useCallback(
    () =>
      runWithCollection("playlist", (collection) => {
        useModalStore
          .getState()
          .openAddAlbumToPlaylist(toAlbumPlaylistDetail(info, collection));
      }),
    [info, runWithCollection],
  );

  const toggleSaveToLibrary = useCallback(
    () => openReleaseLibraryModal(info, inLibrary),
    [inLibrary, info],
  );

  const shareRelease = useCallback(() => shareReleaseTarget(info), [info]);

  const menuItems = useMemo<DropdownMenuItem[]>(
    () =>
      buildReleaseMenuItems(t, {
        inLibrary,
        openRelease,
        playRelease,
        queueRelease,
        addReleaseToPlaylist,
        toggleSaveToLibrary,
        shareRelease,
      }),
    [
      addReleaseToPlaylist,
      inLibrary,
      openRelease,
      playRelease,
      queueRelease,
      shareRelease,
      t,
      toggleSaveToLibrary,
    ],
  );

  return {
    busyAction,
    openRelease,
    playRelease,
    queueRelease,
    addReleaseToPlaylist,
    toggleSaveToLibrary,
    shareRelease,
    menuItems,
  };
}

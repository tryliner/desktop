import { useCallback, useEffect, useState } from "react";
import { AlertFill } from "@mingcute/react";
import {
  useToast,
  DialogActions,
  DialogButton,
  DialogHeader,
} from "@/shared/ui";
import Dialog from "@/shared/ui/Dialog";
import CoverImage from "@/features/covers/ui/CoverImage";
import { useTranslation } from "@/languages";
import type { Track } from "@/shared/types";
import { useModalStore } from "../../store/modalStore";
import { notifyLibraryChanged } from "../../hooks/usePlaylists";
import {
  removeTracksFromPlaylistBatch,
  type BatchProgress,
} from "../../services/playlistBatchOperations";

export default function RemoveFromPlaylistModal() {
  const { toast } = useToast();
  const { t } = useTranslation();

  const open = useModalStore((state) => state.removeFromPlaylistOpen);
  const detail = useModalStore((state) => state.removeFromPlaylistDetail);
  const close = useModalStore((state) => state.closeRemoveFromPlaylist);

  const [removing, setRemoving] = useState(false);
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [failedTracks, setFailedTracks] = useState<Track[]>([]);
  const [removedSoFar, setRemovedSoFar] = useState(0);

  useEffect(() => {
    if (!open) {
      setRemoving(false);
      setProgress(null);
      setFailedTracks([]);
      setRemovedSoFar(0);
    }
  }, [open]);

  const targetTracks: Track[] = (() => {
    if (!detail) return [];
    if (detail.tracks && detail.tracks.length > 0) return detail.tracks;
    if (!detail.playlistItemId) return [];
    return [
      {
        id: detail.trackId,
        playlistItemId: detail.playlistItemId,
        title: detail.trackTitle,
        artists: detail.trackArtists,
        coverUrl: detail.trackCoverUrl,
        durationMs: 0,
        playCount: 0,
      },
    ];
  })();

  const isMulti = targetTracks.length > 1;

  const runRemoval = useCallback(
    async (tracksToRemove: readonly Track[], priorRemoved = 0) => {
      if (!detail?.playlistId || tracksToRemove.length === 0) {
        close();
        return;
      }
      setRemoving(true);
      setFailedTracks([]);
      setProgress({ completed: 0, total: tracksToRemove.length, failed: 0 });
      try {
        const result = await removeTracksFromPlaylistBatch({
          playlistId: detail.playlistId,
          tracks: tracksToRemove,
          onProgress: (p) => setProgress(p),
        });
        notifyLibraryChanged();

        const failedSet = new Set(result.failedTracks);
        const succeededIds = tracksToRemove
          .filter((tr) => !failedSet.has(tr))
          .map((tr) => tr.playlistItemId ?? tr.id);
        if (succeededIds.length > 0) {
          detail.onRemoved?.(succeededIds);
        }

        const totalRemoved = priorRemoved + result.removed;

        if (result.failed > 0) {
          setRemovedSoFar(totalRemoved);
          setFailedTracks(result.failedTracks);
          if (totalRemoved > 0) {
            toast(
              t("playlist.batch.partial_remove_toast", {
                removed: totalRemoved,
                failed: result.failed,
              }),
              "info",
              { description: detail.playlistTitle || undefined },
            );
          }
          return;
        }

        toast(
          isMulti
            ? t("playlist.batch.removed_tracks", { count: totalRemoved })
            : t("common.removed_from_playlist"),
          "info",
          {
            description: isMulti
              ? detail.playlistTitle || undefined
              : detail.trackTitle || undefined,
          },
        );
        close();
      } finally {
        setRemoving(false);
        setProgress(null);
      }
    },
    [close, detail, isMulti, t, toast],
  );

  const progressPct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.completed / progress.total) * 100))
      : 0;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next && !removing ? close() : undefined)}
      maxWidth={400}
    >
      <div className="flex flex-col px-[20px] pb-[20px]">
        <DialogHeader
          className="mb-[16px]"
          title={t("common.are_you_sure")}
          description={
            isMulti
              ? t("playlist.batch.remove_tracks_desc", {
                  count: targetTracks.length,
                })
              : t("common.remove_track_from_playlist_desc")
          }
        />

        {detail && failedTracks.length === 0 && (
          <div className="mb-[18px] flex items-center gap-[14px] rounded-[14px] bg-fill p-[10px]">
            <div className="relative h-[52px] w-[52px] shrink-0 overflow-hidden rounded-control bg-border-alpha-14">
              {detail.trackCoverUrl && (
                <CoverImage
                  src={detail.trackCoverUrl}
                  alt={detail.trackTitle}
                  fill
                  sizes="52px"
                  className="object-cover"
                  unoptimized
                />
              )}
            </div>
            <div className="flex min-w-0 flex-col gap-[2px]">
              <span className="truncate text-label font-[500] text-text-primary">
                {isMulti
                  ? t("playlist.selection.selected_count", {
                      count: targetTracks.length,
                    })
                  : detail.trackTitle}
              </span>
              <span className="truncate text-caption text-text-tertiary">
                {isMulti
                  ? detail.playlistTitle ||
                    targetTracks
                      .slice(0, 2)
                      .map((tr) => tr.title)
                      .join(", ")
                  : detail.trackArtists}
              </span>
            </div>
          </div>
        )}

        {removing && progress && progress.total > 1 && (
          <div className="mb-[16px] flex flex-col gap-[6px] rounded-control bg-fill px-[12px] py-[10px]">
            <div className="flex items-center justify-between text-caption text-text-secondary">
              <span>{t("common.removing")}</span>
              <span className="tabular-nums text-text-primary">
                {progress.completed} / {progress.total}
              </span>
            </div>
            <div className="h-[5px] w-full overflow-hidden rounded-full bg-bg-elevated">
              <div
                className="h-full rounded-full bg-red-400 transition-[width] duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {failedTracks.length > 0 && !removing && (
          <div className="mb-[16px] flex flex-col gap-[8px] rounded-control bg-bg-elevated/80 p-[12px]">
            <div className="flex items-center gap-[8px] text-body font-[500] text-text-primary">
              <AlertFill size={16} className="shrink-0 text-red-400" />
              <span>
                {t("playlist.batch.partial_remove_title", {
                  failed: failedTracks.length,
                  removed: removedSoFar,
                })}
              </span>
            </div>
            <ul className="m-0 list-disc pl-[18px] text-caption text-text-tertiary">
              {failedTracks.slice(0, 4).map((tr, i) => (
                <li key={`${tr.id}-${i}`} className="truncate">
                  {tr.title}
                </li>
              ))}
            </ul>
          </div>
        )}

        <DialogActions>
          <DialogButton onClick={close} disabled={removing}>
            {failedTracks.length > 0 ? t("common.done") : t("common.cancel")}
          </DialogButton>
          {failedTracks.length > 0 ? (
            <DialogButton
              variant="danger"
              onClick={() => void runRemoval(failedTracks, removedSoFar)}
              loading={removing}
            >
              {t("playlist.batch.retry_failed", {
                count: failedTracks.length,
              })}
            </DialogButton>
          ) : (
            <DialogButton
              variant="danger"
              onClick={() => void runRemoval(targetTracks)}
              loading={removing}
              disabled={!detail?.playlistId || targetTracks.length === 0}
            >
              {removing ? t("common.removing") : t("common.confirm")}
            </DialogButton>
          )}
        </DialogActions>
      </div>
    </Dialog>
  );
}

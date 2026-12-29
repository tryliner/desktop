import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import {
  PlaylistFill,
  Search2Line,
  CloseCircleFill,
  AddLine,
  AlertFill,
  Refresh1Line,
} from "@mingcute/react";
import { useToast } from "@/shared/ui";
import TextInput from "@/shared/ui/TextInput";
import Dialog from "@/shared/ui/Dialog";
import { DialogActions, DialogButton } from "@/shared/ui";
import CoverImage from "@/features/covers/ui/CoverImage";
import { useTranslation } from "@/languages";
import type { Track } from "@/shared/types";
import { useAddPlaylistTrackList, usePlaylistsList } from "../../hooks";
import { notifyLibraryChanged } from "../../hooks/usePlaylists";
import { useModalStore, type TrackDetail } from "../../store/modalStore";
import {
  addTracksToPlaylistBatch,
  analyzePlaylistDuplicates,
  fetchPlaylistTracksForCheck,
  type BatchAddResult,
  type BatchProgress,
  type DuplicateAnalysis,
  type DuplicateStrategy,
} from "../../services/playlistBatchOperations";

function payloadToSingleTrack(payload: TrackDetail): Track {
  if (payload.track) return payload.track;
  return {
    id: payload.id,
    title: payload.title,
    artists: payload.artists,
    coverUrl: payload.coverUrl,
    durationMs: payload.durationMs ?? 0,
    playCount: 0,
  };
}

interface DuplicatePromptState {
  playlistId: string;
  playlistTitle: string;
  existingTracks: Track[];
  analysis: DuplicateAnalysis;
}

interface FailureReportState {
  playlistId: string;
  playlistTitle: string;
  existingTracks: Track[];
  addedTotal: number;
  skippedTotal: number;
  failedTracks: Track[];
}

export default function AddToPlaylistModal() {
  const { toast } = useToast();
  const { t } = useTranslation();

  const open = useModalStore((state) => state.addToPlaylistOpen);
  const payload = useModalStore((state) => state.addToPlaylistTrack);
  const album = useModalStore((state) => state.addToPlaylistAlbum);
  const close = useModalStore((state) => state.closeAddToPlaylist);
  const openCreatePlaylist = useModalStore((state) => state.openCreatePlaylist);
  const addTrackList = useAddPlaylistTrackList();

  const [resolvedTracks, setResolvedTracks] = useState<Track[]>([]);
  const [loadingTracks, setLoadingTracks] = useState(false);
  const [loadTracksError, setLoadTracksError] = useState(false);
  const [checkingPlaylistId, setCheckingPlaylistId] = useState<string | null>(
    null,
  );
  const [addingPlaylistId, setAddingPlaylistId] = useState<string | null>(null);
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [duplicatePrompt, setDuplicatePrompt] =
    useState<DuplicatePromptState | null>(null);
  const [failureReport, setFailureReport] = useState<FailureReportState | null>(
    null,
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [scrollMask, setScrollMask] = useState(
    "linear-gradient(to bottom, black 0%, black 100%)",
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const { data: playlistData } = usePlaylistsList();

  const loadPayloadTracks = useCallback(async (detail: TrackDetail) => {
    if (detail.tracks && detail.tracks.length > 0) {
      setResolvedTracks(detail.tracks);
      setLoadingTracks(false);
      setLoadTracksError(false);
      return;
    }
    if (detail.loadTracks) {
      setLoadingTracks(true);
      setLoadTracksError(false);
      try {
        const loaded = await detail.loadTracks();
        setResolvedTracks(loaded);
      } catch {
        setLoadTracksError(true);
        setResolvedTracks([]);
      } finally {
        setLoadingTracks(false);
      }
      return;
    }
    setResolvedTracks([payloadToSingleTrack(detail)]);
    setLoadingTracks(false);
    setLoadTracksError(false);
  }, []);

  useEffect(() => {
    if (!open || (!payload && !album)) {
      setSearchQuery("");
      setResolvedTracks([]);
      setLoadingTracks(false);
      setLoadTracksError(false);
      setCheckingPlaylistId(null);
      setAddingPlaylistId(null);
      setProgress(null);
      setDuplicatePrompt(null);
      setFailureReport(null);
      return;
    }
    if (payload) {
      void loadPayloadTracks(payload);
    }
  }, [open, payload, album, loadPayloadTracks]);

  const rawPlaylists = useMemo(
    () => payload?.playlists ?? playlistData?.playlists ?? [],
    [payload?.playlists, playlistData?.playlists],
  );

  const playlists = useMemo(() => {
    if (!searchQuery.trim()) return rawPlaylists;
    const q = searchQuery.toLowerCase().trim();
    return rawPlaylists.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        (p.description ? p.description.toLowerCase().includes(q) : false),
    );
  }, [rawPlaylists, searchQuery]);

  const updateScrollMask = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const { scrollTop, clientHeight, scrollHeight } = el;
    const showTop = scrollTop > 4;
    const showBottom = scrollTop + clientHeight < scrollHeight - 4;

    let stops = "";
    if (showTop) stops += "transparent 0%, black 6%, ";
    else stops += "black 0%, black 6%, ";
    if (showBottom) stops += "black 94%, transparent 100%";
    else stops += "black 94%, black 100%";

    setScrollMask(`linear-gradient(to bottom, ${stops})`);
  }, []);

  useEffect(() => {
    if (rawPlaylists.length >= 5) {
      updateScrollMask();
    }
  }, [open, rawPlaylists.length, playlists.length, updateScrollMask]);

  const handleAddAlbumToPlaylist = async (playlistId: string) => {
    if (!album) return;
    const targetPlaylist = rawPlaylists.find((p) => p.id === playlistId);
    setAddingPlaylistId(playlistId);
    try {
      const result = await addTrackList.mutateAsync({
        playlistId,
        trackIds: album.trackIds,
      });
      if (result.added > 0) {
        toast(t("common.added_to_playlist"), "checkmark", {
          description: [
            t("common.tracks", { count: result.added }),
            targetPlaylist?.title,
          ]
            .filter(Boolean)
            .join(" · "),
        });
        close();
      } else if (result.duplicates > 0) {
        toast(t("common.album_already_in_playlist"), "error", {
          description: targetPlaylist?.title || undefined,
        });
      } else {
        toast(t("common.failed_add_playlist"), "error");
      }
    } catch {
      toast(t("common.failed_add_playlist"), "error");
    } finally {
      setAddingPlaylistId(null);
    }
  };

  const executeBatchAdd = useCallback(
    async (
      playlistId: string,
      playlistTitle: string,
      tracksToAdd: readonly Track[],
      existingTracks: readonly Track[],
      duplicateStrategy: DuplicateStrategy,
      accumulated?: { added: number; skipped: number },
    ) => {
      setAddingPlaylistId(playlistId);
      setDuplicatePrompt(null);
      setProgress({ completed: 0, total: tracksToAdd.length, failed: 0 });
      try {
        const result: BatchAddResult = await addTracksToPlaylistBatch({
          playlistId,
          tracks: tracksToAdd,
          existingTracks,
          duplicateStrategy,
          onProgress: (p) => setProgress(p),
        });
        notifyLibraryChanged();

        const addedTotal = (accumulated?.added ?? 0) + result.added;
        const skippedTotal =
          (accumulated?.skipped ?? 0) + result.skippedDuplicates;

        if (result.failed > 0) {
          setFailureReport({
            playlistId,
            playlistTitle,
            existingTracks: [...existingTracks],
            addedTotal,
            skippedTotal,
            failedTracks: result.failedTracks,
          });
          if (addedTotal > 0) {
            toast(
              t("playlist.batch.partial_add_toast", {
                added: addedTotal,
                failed: result.failed,
              }),
              "info",
              { description: playlistTitle },
            );
          }
          return;
        }

        if (addedTotal === 0 && skippedTotal > 0) {
          toast(
            resolvedTracks.length > 1
              ? t("playlist.batch.all_duplicates", {
                  count: skippedTotal,
                  playlist: playlistTitle,
                })
              : t("common.track_already_in_playlist"),
            "info",
            { description: playlistTitle },
          );
        } else if (resolvedTracks.length > 1) {
          toast(
            skippedTotal > 0
              ? t("playlist.batch.added_with_skipped", {
                  added: addedTotal,
                  skipped: skippedTotal,
                })
              : t("playlist.batch.added_tracks", { count: addedTotal }),
            "checkmark",
            { description: playlistTitle },
          );
        } else {
          toast(t("common.added_to_playlist"), "checkmark", {
            description: playlistTitle || undefined,
          });
        }
        close();
      } catch {
        toast(t("common.failed_add_playlist"), "error");
      } finally {
        setAddingPlaylistId(null);
        setProgress(null);
      }
    },
    [close, resolvedTracks.length, t, toast],
  );

  const handleSelectPlaylist = async (playlistId: string) => {
    if (checkingPlaylistId || addingPlaylistId) return;
    if (album && !payload) {
      await handleAddAlbumToPlaylist(playlistId);
      return;
    }
    if (!payload || resolvedTracks.length === 0) return;
    const targetPlaylist = rawPlaylists.find((p) => p.id === playlistId);
    const playlistTitle = targetPlaylist?.title ?? "";

    setCheckingPlaylistId(playlistId);
    try {
      const existingTracks = await fetchPlaylistTracksForCheck(playlistId);
      const analysis = analyzePlaylistDuplicates(
        resolvedTracks,
        existingTracks,
      );

      if (analysis.duplicates.length > 0) {
        setDuplicatePrompt({
          playlistId,
          playlistTitle,
          existingTracks,
          analysis,
        });
        return;
      }

      await executeBatchAdd(
        playlistId,
        playlistTitle,
        resolvedTracks,
        existingTracks,
        "skip",
      );
    } finally {
      setCheckingPlaylistId(null);
    }
  };

  const handleNewPlaylist = () => {
    if (album && !payload) {
      const pendingAlbum = album;
      close();
      openCreatePlaylist(undefined, null, pendingAlbum);
      return;
    }
    if (!payload) return;
    const carried: TrackDetail = {
      ...payload,
      tracks: resolvedTracks.length > 0 ? resolvedTracks : payload.tracks,
    };
    close();
    openCreatePlaylist(undefined, carried, null);
  };

  const isBusy = Boolean(checkingPlaylistId || addingPlaylistId);
  const isBatch =
    Boolean(album) ||
    payload?.sourceType === "album" ||
    payload?.sourceType === "tracks" ||
    resolvedTracks.length > 1;
  const summaryTitle =
    payload?.sourceTitle || payload?.title || album?.title || "";
  const summaryCover =
    payload?.sourceCoverUrl || payload?.coverUrl || album?.coverUrl || "";
  const summarySubtitle =
    album && !payload
      ? [album.artists, t("common.tracks", { count: album.trackIds.length })]
          .filter(Boolean)
          .join(" · ")
      : isBatch
        ? loadingTracks
          ? t("playlist.batch.loading_tracks")
          : t("common.tracks", { count: resolvedTracks.length })
        : payload?.artists || "";

  const progressPct =
    progress && progress.total > 0
      ? Math.min(100, Math.round((progress.completed / progress.total) * 100))
      : 0;
  const hasSubject = Boolean(payload || album);
  const canSelectPlaylist = Boolean(
    album || (resolvedTracks.length > 0 && !loadingTracks),
  );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) =>
        !next && !addingPlaylistId ? close() : undefined
      }
      maxWidth={430}
      animateHeight
    >
      <div className="flex flex-col gap-[12px] px-[12px] pb-[12px]">
        <div className="px-[8px] pt-[4px]">
          <h2 className="m-0 text-heading font-[600] tracking-[-0.01em] text-text-primary">
            {payload?.sourceType === "album" || album
              ? t("common.add_album_to_playlist")
              : t("common.add_to_playlist")}
          </h2>

          {hasSubject && (
            <div className="mt-[10px] flex items-center gap-[10px] rounded-control bg-bg-elevated/60 px-[10px] py-[8px]">
              <div className="relative flex h-[40px] w-[40px] shrink-0 items-center justify-center overflow-hidden rounded-control bg-bg-elevated">
                {summaryCover ? (
                  <CoverImage
                    src={summaryCover}
                    alt={summaryTitle}
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                ) : (
                  <span className="text-title font-[600] text-text-tertiary">
                    {summaryTitle.charAt(0).toUpperCase() || "#"}
                  </span>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-[1px]">
                <span className="truncate text-body font-[500] text-text-primary">
                  {summaryTitle}
                </span>
                <span className="truncate text-caption text-text-tertiary">
                  {summarySubtitle}
                </span>
              </div>
              {loadingTracks && (
                <span className="h-[15px] w-[15px] shrink-0 animate-spin rounded-full border-[2px] border-text-tertiary border-t-text-primary" />
              )}
            </div>
          )}
        </div>

        {loadTracksError && payload && (
          <div className="mx-[8px] flex flex-col items-center gap-[10px] rounded-control bg-bg-elevated/70 px-[14px] py-[18px] text-center">
            <AlertFill size={22} className="text-amber-400" />
            <p className="m-0 text-body text-text-secondary">
              {t("playlist.batch.failed_load_tracks")}
            </p>
            <DialogButton
              type="button"
              onClick={() => void loadPayloadTracks(payload)}
            >
              <span className="inline-flex items-center gap-[6px]">
                <Refresh1Line size={14} />
                {t("offline.try_again")}
              </span>
            </DialogButton>
          </div>
        )}

        {addingPlaylistId && progress && (
          <div className="mx-[8px] flex flex-col gap-[8px] rounded-control bg-bg-elevated/70 px-[12px] py-[12px]">
            <div className="flex items-center justify-between text-caption text-text-secondary">
              <span>{t("playlist.batch.adding_progress")}</span>
              <span className="tabular-nums font-[500] text-text-primary">
                {progress.completed} / {progress.total}
              </span>
            </div>
            <div className="h-[6px] w-full overflow-hidden rounded-full bg-fill">
              <div
                className="h-full rounded-full bg-text-primary transition-[width] duration-150"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {duplicatePrompt && !addingPlaylistId && (
          <div className="mx-[8px] flex flex-col gap-[12px] rounded-item bg-bg-elevated/75 p-[14px]">
            <div className="flex items-start gap-[10px]">
              <AlertFill
                size={18}
                className="mt-[2px] shrink-0 text-amber-400"
              />
              <div className="flex min-w-0 flex-col gap-[4px]">
                <p className="m-0 text-body font-[500] text-text-primary">
                  {duplicatePrompt.analysis.unique.length === 0
                    ? t("playlist.batch.duplicates_all_title", {
                        count: duplicatePrompt.analysis.duplicates.length,
                        playlist: duplicatePrompt.playlistTitle,
                      })
                    : t("playlist.batch.duplicates_some_title", {
                        duplicates: duplicatePrompt.analysis.duplicates.length,
                        total: resolvedTracks.length,
                        playlist: duplicatePrompt.playlistTitle,
                      })}
                </p>
                <p className="m-0 text-caption text-text-secondary">
                  {duplicatePrompt.analysis.duplicates
                    .slice(0, 3)
                    .map((tr) => tr.title)
                    .join(", ")}
                  {duplicatePrompt.analysis.duplicates.length > 3
                    ? ` +${duplicatePrompt.analysis.duplicates.length - 3}`
                    : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-[6px]">
              {duplicatePrompt.analysis.unique.length > 0 && (
                <DialogButton
                  type="button"
                  variant="primary"
                  onClick={() =>
                    void executeBatchAdd(
                      duplicatePrompt.playlistId,
                      duplicatePrompt.playlistTitle,
                      resolvedTracks,
                      duplicatePrompt.existingTracks,
                      "skip",
                    )
                  }
                >
                  {t("playlist.batch.add_new_only", {
                    count: duplicatePrompt.analysis.unique.length,
                  })}
                </DialogButton>
              )}

              <div className="flex items-center gap-[8px]">
                <DialogButton
                  type="button"
                  className="flex-1"
                  onClick={() => setDuplicatePrompt(null)}
                >
                  {t("common.back")}
                </DialogButton>
                <DialogButton
                  type="button"
                  className="flex-1"
                  onClick={handleNewPlaylist}
                >
                  {t("library.create_playlist")}
                </DialogButton>
              </div>
            </div>
          </div>
        )}

        {failureReport && !addingPlaylistId && (
          <div className="mx-[8px] flex flex-col gap-[12px] rounded-item bg-bg-elevated/75 p-[14px]">
            <div className="flex items-start gap-[10px]">
              <AlertFill size={18} className="mt-[2px] shrink-0 text-red-400" />
              <div className="flex min-w-0 flex-col gap-[4px]">
                <p className="m-0 text-body font-[500] text-text-primary">
                  {t("playlist.batch.partial_failure_title", {
                    failed: failureReport.failedTracks.length,
                  })}
                </p>
                <p className="m-0 text-caption text-text-secondary">
                  {t("playlist.batch.partial_failure_summary", {
                    added: failureReport.addedTotal,
                    skipped: failureReport.skippedTotal,
                    failed: failureReport.failedTracks.length,
                  })}
                </p>
                <ul className="m-0 mt-[4px] list-disc pl-[16px] text-caption text-text-tertiary">
                  {failureReport.failedTracks.slice(0, 4).map((tr, i) => (
                    <li key={`${tr.id}-${i}`} className="truncate">
                      {tr.title}
                    </li>
                  ))}
                  {failureReport.failedTracks.length > 4 && (
                    <li>
                      +{failureReport.failedTracks.length - 4}{" "}
                      {t("common.more")}
                    </li>
                  )}
                </ul>
              </div>
            </div>

            <DialogActions>
              <DialogButton type="button" onClick={close}>
                {t("common.done")}
              </DialogButton>
              <DialogButton
                type="button"
                variant="primary"
                onClick={() => {
                  const report = failureReport;
                  setFailureReport(null);
                  void executeBatchAdd(
                    report.playlistId,
                    report.playlistTitle,
                    report.failedTracks,
                    report.existingTracks,
                    "allow",
                    {
                      added: report.addedTotal,
                      skipped: report.skippedTotal,
                    },
                  );
                }}
              >
                {t("playlist.batch.retry_failed", {
                  count: failureReport.failedTracks.length,
                })}
              </DialogButton>
            </DialogActions>
          </div>
        )}

        {!duplicatePrompt && !failureReport && !loadTracksError && (
          <>
            {rawPlaylists.length >= 5 && (
              <div className="px-[8px]">
                <TextInput
                  size="sm"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("library.search_playlists")}
                  icon={<Search2Line size={16} />}
                  rightSlot={
                    searchQuery ? (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="flex cursor-pointer items-center justify-center border-none bg-transparent p-0 text-text-tertiary hover:text-text-primary"
                      >
                        <CloseCircleFill size={15} />
                      </button>
                    ) : null
                  }
                  className="!h-[36px] w-full rounded-control !border-transparent bg-bg-elevated text-body"
                />
              </div>
            )}

            <div
              ref={scrollRef}
              onScroll={rawPlaylists.length >= 5 ? updateScrollMask : undefined}
              style={
                rawPlaylists.length >= 5
                  ? {
                      WebkitMaskImage: scrollMask,
                      maskImage: scrollMask,
                    }
                  : undefined
              }
              className="flex max-h-[300px] flex-col gap-[2px] overflow-y-auto"
            >
              {playlists.length > 0 ? (
                playlists.map((playlist) => {
                  const rowBusy =
                    checkingPlaylistId === playlist.id ||
                    addingPlaylistId === playlist.id;
                  return (
                    <button
                      key={playlist.id}
                      type="button"
                      disabled={isBusy || !canSelectPlaylist}
                      onClick={() => void handleSelectPlaylist(playlist.id)}
                      className="group flex w-full cursor-pointer items-center gap-[12px] rounded-control border-none bg-transparent p-[8px] text-left transition-colors hover:bg-bg-elevated active:bg-border-alpha-14 disabled:opacity-50"
                    >
                      <div className="relative flex h-[44px] w-[44px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-bg-elevated">
                        {playlist.coverUrl ? (
                          <CoverImage
                            src={playlist.coverUrl}
                            alt={playlist.title}
                            fill
                            sizes="44px"
                            className="object-cover"
                          />
                        ) : (
                          <PlaylistFill
                            size={20}
                            className="text-text-tertiary"
                          />
                        )}
                      </div>

                      <div className="flex min-w-0 flex-1 flex-col gap-[1px]">
                        <span className="truncate text-body font-[500] text-text-primary">
                          {playlist.title}
                        </span>
                        <span className="text-caption tabular-nums text-text-tertiary">
                          {t("common.tracks", { count: playlist.trackCount })}
                        </span>
                      </div>

                      {rowBusy ? (
                        <span className="h-[14px] w-[14px] shrink-0 animate-spin rounded-full border-[2px] border-text-tertiary border-t-text-primary" />
                      ) : (
                        <span className="flex h-[28px] w-[28px] shrink-0 items-center justify-center rounded-full text-text-tertiary transition-colors group-hover:bg-border-alpha-14 group-hover:text-text-primary">
                          <AddLine size={18} />
                        </span>
                      )}
                    </button>
                  );
                })
              ) : (
                <div className="mx-[8px] flex flex-col items-center gap-[8px] rounded-control bg-bg-elevated/60 px-[12px] py-[24px] text-center">
                  <span className="flex h-[36px] w-[36px] items-center justify-center rounded-full bg-bg-elevated text-text-tertiary">
                    <PlaylistFill size={18} />
                  </span>
                  <p className="m-0 text-body text-text-secondary">
                    {searchQuery
                      ? t("common.try_another_search_clear")
                      : t("common.no_playlists_yet")}
                  </p>
                </div>
              )}
            </div>

            <div className="px-[8px] pb-[8px]">
              <DialogActions>
                <DialogButton
                  type="button"
                  disabled={isBusy}
                  onClick={handleNewPlaylist}
                >
                  <span className="inline-flex items-center gap-[6px]">
                    <AddLine size={16} />
                    {t("library.create_playlist")}
                  </span>
                </DialogButton>
              </DialogActions>
            </div>
          </>
        )}
      </div>
    </Dialog>
  );
}

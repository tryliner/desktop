import { useState, useMemo, useRef, useCallback, useEffect } from "react";
import {
  PlaylistFill,
  Search2Line,
  CloseCircleFill,
  AddLine,
  CheckLine,
  HeartFill,
} from "@mingcute/react";
import { useToast } from "@/shared/ui";
import TextInput from "@/shared/ui/TextInput";
import Dialog from "@/shared/ui/Dialog";
import { DialogActions, DialogButton } from "@/shared/ui";
import CoverImage from "@/features/covers/ui/CoverImage";
import { useTranslation } from "@/languages";
import {
  ensurePlaylistMemberships,
  getPlaylistMembershipItemId,
  isPlaylistMembershipReady,
  isTrackInPlaylist,
  refreshPlaylistMembership,
  useAddPlaylistTrackList,
  useAddPlaylistTracks,
  useIsTrackLiked,
  useLikedTrackCount,
  usePlaylistMembershipVersion,
  usePlaylistsList,
  useRemovePlaylistTracks,
  useToggleTrackLike,
} from "../../hooks";
import { useModalStore } from "../../store/modalStore";

function SavedMark({ saved }: { saved: boolean }) {
  if (saved) {
    return (
      <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-accent-brand text-btn-primary-text">
        <CheckLine size={14} />
      </span>
    );
  }
  return (
    <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 border-border-alpha-33 text-text-tertiary transition-colors group-hover:border-text-tertiary group-hover:text-text-primary">
      <AddLine
        size={13}
        className="opacity-0 transition-opacity group-hover:opacity-100"
      />
    </span>
  );
}

export default function AddToPlaylistModal() {
  const { toast } = useToast();
  const { t } = useTranslation();

  const open = useModalStore((state) => state.addToPlaylistOpen);
  const track = useModalStore((state) => state.addToPlaylistTrack);
  const album = useModalStore((state) => state.addToPlaylistAlbum);
  const close = useModalStore((state) => state.closeAddToPlaylist);
  const openCreatePlaylist = useModalStore((state) => state.openCreatePlaylist);

  const [addingTo, setAddingTo] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [scrollMask, setScrollMask] = useState(
    "linear-gradient(to bottom, black 0%, black 100%)",
  );

  const scrollRef = useRef<HTMLDivElement>(null);
  const { data: playlistData } = usePlaylistsList();
  const addTrack = useAddPlaylistTracks();
  const addTrackList = useAddPlaylistTrackList();
  const removeTracks = useRemovePlaylistTracks();
  const toggleLike = useToggleTrackLike();
  const liked = useIsTrackLiked(track?.id);
  const { data: likedCount } = useLikedTrackCount();
  usePlaylistMembershipVersion();

  const subject = track
    ? {
        title: track.title,
        subtitle: track.artists,
        coverUrl: track.coverUrl,
      }
    : album
      ? {
          title: album.title,
          subtitle: [
            album.artists,
            t("common.tracks", { count: album.trackIds.length }),
          ]
            .filter(Boolean)
            .join(" · "),
          coverUrl: album.coverUrl,
        }
      : null;

  const rawPlaylists = useMemo(
    () => track?.playlists ?? playlistData?.playlists ?? [],
    [track?.playlists, playlistData?.playlists],
  );

  const membershipPlaylistIds = useMemo(
    () =>
      (playlistData?.playlists ?? rawPlaylists).map((playlist) => playlist.id),
    [playlistData?.playlists, rawPlaylists],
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

  // update dynamic top and bottom scroll fade mask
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
    if (!open) {
      setSearchQuery("");
    }
  }, [open]);

  useEffect(() => {
    if (rawPlaylists.length >= 5) {
      updateScrollMask();
    }
  }, [open, rawPlaylists.length, playlists.length, updateScrollMask]);

  useEffect(() => {
    if (open && track) {
      ensurePlaylistMemberships(membershipPlaylistIds, { retryFailed: true });
    }
  }, [open, track, membershipPlaylistIds]);

  const handleAddAlbumToPlaylist = async (playlistId: string) => {
    if (!album) return;
    const targetPlaylist = playlists.find((p) => p.id === playlistId);
    setAddingTo(playlistId);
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
      setAddingTo(null);
    }
  };

  const handleToggleTrackInPlaylist = async (playlistId: string) => {
    if (!track || !isPlaylistMembershipReady(playlistId)) return;
    const targetPlaylist = playlists.find((p) => p.id === playlistId);
    const removing = isTrackInPlaylist(playlistId, track.id);
    setAddingTo(playlistId);
    try {
      if (removing) {
        let itemId = getPlaylistMembershipItemId(playlistId, track.id);
        if (!itemId) {
          await refreshPlaylistMembership(playlistId);
          itemId = getPlaylistMembershipItemId(playlistId, track.id);
        }
        if (!itemId) {
          toast(t("common.failed_to_remove_track"), "error");
          return;
        }
        await removeTracks.mutateAsync({ playlistId, itemId });
        toast(t("common.removed_from_playlist"), "info", {
          description: targetPlaylist?.title || undefined,
        });
        return;
      }

      const result = await addTrack.mutateAsync({
        playlistId,
        trackId: track.id,
      });
      if (result.duplicates > 0) {
        toast(t("common.track_already_in_playlist"), "error", {
          description: track.title || undefined,
        });
      } else if (result.added === 0) {
        // rejected: neither the client nor the server catalog knows the track
        toast(t("common.failed_add_playlist"), "error");
      } else {
        toast(t("common.added_to_playlist"), "checkmark", {
          description: targetPlaylist?.title || undefined,
        });
      }
    } catch {
      toast(
        t(
          removing
            ? "common.failed_to_remove_track"
            : "common.failed_add_playlist",
        ),
        "error",
      );
    } finally {
      setAddingTo(null);
    }
  };

  const handleAddToPlaylist = async (playlistId: string) => {
    if (album) {
      await handleAddAlbumToPlaylist(playlistId);
      return;
    }
    await handleToggleTrackInPlaylist(playlistId);
  };

  const handleNewPlaylist = () => {
    const pendingTrack = track;
    const pendingAlbum = album;
    close();
    openCreatePlaylist(undefined, pendingTrack, pendingAlbum);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? close() : undefined)}
      maxWidth={400}
      animateHeight
    >
      {/* outer gutters live here (12px); rows bleed only 8px on hover so
          cover art sits at the same 20px inset as the header text */}
      <div className="flex flex-col gap-[12px] px-[12px] pb-[12px]">
        <div className="px-[8px] pt-[4px]">
          <h2 className="m-0 text-heading font-[600] tracking-[-0.01em] text-text-primary">
            {t("common.add_to_playlist")}
          </h2>
          {subject && (
            <div className="mt-[10px] flex items-center gap-[10px] rounded-control bg-bg-elevated/60 px-[10px] py-[8px]">
              <div className="relative h-[40px] w-[40px] shrink-0 overflow-hidden rounded-control bg-bg-elevated flex items-center justify-center">
                {subject.coverUrl ? (
                  <CoverImage
                    src={subject.coverUrl}
                    alt={subject.title}
                    fill
                    sizes="40px"
                    className="object-cover"
                  />
                ) : (
                  <span className="text-title font-[600] text-text-tertiary">
                    {subject.title.charAt(0).toUpperCase()}
                  </span>
                )}
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-[1px]">
                <span className="truncate text-body font-[500] text-text-primary">
                  {subject.title}
                </span>
                <span className="truncate text-caption text-text-tertiary">
                  {subject.subtitle}
                </span>
              </div>
            </div>
          )}
        </div>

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
                    className="border-none bg-transparent p-0 text-text-tertiary hover:text-text-primary cursor-pointer flex items-center justify-center"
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
          className="flex flex-col gap-[2px] max-h-[300px] overflow-y-auto"
        >
          {track && (
            <button
              type="button"
              aria-pressed={liked}
              onClick={() =>
                toggleLike(track.id, {
                  onError: () =>
                    toast(t("common.error_something_wrong"), "error"),
                })
              }
              className="flex items-center gap-[12px] p-[8px] rounded-control transition-colors hover:bg-bg-elevated active:bg-border-alpha-14 text-left group w-full border-none bg-transparent cursor-pointer"
            >
              <div className="relative h-[44px] w-[44px] rounded-lg bg-bg-elevated overflow-hidden shrink-0 flex items-center justify-center">
                <HeartFill size={20} className="text-accent-brand-text" />
              </div>
              <div className="flex flex-col gap-[1px] min-w-0 flex-1">
                <span className="text-body font-[500] text-text-primary truncate">
                  {t("playlist.liked_songs")}
                </span>
                <span className="text-caption text-text-tertiary tabular-nums">
                  {t("common.tracks", { count: likedCount ?? 0 })}
                </span>
              </div>
              <SavedMark saved={liked} />
            </button>
          )}
          {playlists.length > 0 ? (
            playlists.map((playlist) => {
              const ready = isPlaylistMembershipReady(playlist.id);
              return (
                <button
                  key={playlist.id}
                  type="button"
                  aria-pressed={
                    track && ready
                      ? isTrackInPlaylist(playlist.id, track.id)
                      : undefined
                  }
                  disabled={addingTo !== null || (Boolean(track) && !ready)}
                  onClick={() => handleAddToPlaylist(playlist.id)}
                  className="flex items-center gap-[12px] p-[8px] rounded-control transition-colors hover:bg-bg-elevated active:bg-border-alpha-14 text-left group w-full border-none bg-transparent cursor-pointer disabled:opacity-50"
                >
                  <div className="relative h-[44px] w-[44px] rounded-lg bg-bg-elevated overflow-hidden shrink-0 flex items-center justify-center">
                    {playlist.coverUrl ? (
                      <CoverImage
                        src={playlist.coverUrl}
                        alt={playlist.title}
                        fill
                        sizes="44px"
                        className="object-cover"
                      />
                    ) : (
                      <PlaylistFill size={20} className="text-text-tertiary" />
                    )}
                  </div>

                  <div className="flex flex-col gap-[1px] min-w-0 flex-1">
                    <span className="text-body font-[500] text-text-primary truncate">
                      {playlist.title}
                    </span>
                    <span className="text-caption text-text-tertiary tabular-nums">
                      {t("common.tracks", { count: playlist.trackCount })}
                    </span>
                  </div>

                  {addingTo === playlist.id || (track && !ready) ? (
                    <span className="h-[14px] w-[14px] animate-spin rounded-full border-[2px] border-text-tertiary border-t-text-primary shrink-0" />
                  ) : track ? (
                    <SavedMark
                      saved={isTrackInPlaylist(playlist.id, track.id)}
                    />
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
            <DialogButton type="button" onClick={handleNewPlaylist}>
              <span className="inline-flex items-center gap-[6px]">
                <AddLine size={16} />
                {t("library.create_playlist")}
              </span>
            </DialogButton>
          </DialogActions>
        </div>
      </div>
    </Dialog>
  );
}

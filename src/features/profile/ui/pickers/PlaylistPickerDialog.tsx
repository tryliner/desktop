import { useEffect, useMemo, useState } from "react";
import { LockLine, PlaylistLine, SearchLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
import { cn } from "@/shared/lib";
import Dialog from "@/shared/ui/Dialog";
import { DialogActions, DialogButton, DialogHeader } from "@/shared/ui";
import {
  AutoHeight,
  Cover,
  FadeSwap,
  PickerNote,
  PickerRow,
  SearchField,
  SkeletonRows,
} from "./pickerParts";

/** playlists one pinned module holds, as the api allows */
const MIN_PINNED = 2;
const MAX_PINNED = 4;
/** a search shows once there are more playlists than this */
const SEARCH_FROM = 8;

interface PickablePlaylist {
  id: string;
  title: string;
  isPublic: boolean;
  trackCount?: number;
  coverUrls?: string[];
}

interface PlaylistPickerDialogProps {
  open: boolean;
  /** the playlists pinned now, in order */
  selected: string[];
  onClose: () => void;
  onPick: (playlistIds: string[]) => void;
}

/**
 * Picks up to four of the owner's playlists to pin, in the order they are ticked. Only public
 * playlists can be pinned; a private one is shown locked.
 */
export default function PlaylistPickerDialog({
  open,
  selected,
  onClose,
  onPick,
}: PlaylistPickerDialogProps) {
  const { t } = useTranslation();
  const [playlists, setPlaylists] = useState<PickablePlaylist[] | null>(null);
  const [picked, setPicked] = useState<string[]>(selected);
  const [filter, setFilter] = useState("");

  // mounted per opening (see the caller), so the selection starts from `selected` each time
  useEffect(() => {
    if (!open) return;
    api
      .listPlaylists()
      .then((answer) => setPlaylists(answer.items))
      .catch(() => setPlaylists([]));
  }, [open]);

  const shown = useMemo(() => {
    const wanted = filter.trim().toLowerCase();
    if (!playlists || !wanted) return playlists ?? [];
    return playlists.filter((playlist) =>
      playlist.title.toLowerCase().includes(wanted),
    );
  }, [filter, playlists]);

  const toggle = (id: string) =>
    setPicked((prev) =>
      prev.includes(id)
        ? prev.filter((p) => p !== id)
        : prev.length < MAX_PINNED
          ? [...prev, id]
          : prev,
    );

  const isValidCount = picked.length === 2 || picked.length === 4;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
      maxWidth={420}
      zIndex={260}
      backdropClassName="bg-black/40 !backdrop-blur-none"
      className="flex flex-col !bg-[#f5f5f7] dark:!bg-[#161618] !backdrop-blur-none !backdrop-saturate-100"
    >
      <AutoHeight className="flex flex-col gap-3">
        <DialogHeader
          title={t("profile.picker.playlists_title")}
          description={t("profile.picker.playlists_hint", {
            min: MIN_PINNED,
            count: MAX_PINNED,
          })}
          trailing={
            <span
              className={cn(
                "flex h-7 items-center rounded-control px-2.5 text-body font-[600] tabular-nums transition-colors duration-150",
                isValidCount
                  ? "bg-btn-primary-bg text-btn-primary-text"
                  : "bg-fill text-text-tertiary",
              )}
            >
              {picked.length} / {MAX_PINNED}
            </span>
          }
        />
        {playlists && playlists.length > SEARCH_FROM ? (
          <SearchField
            autoFocus
            value={filter}
            onChange={setFilter}
            placeholder={t("common.search")}
          />
        ) : null}
        <FadeSwap
          swapKey={
            playlists === null
              ? "loading"
              : `ready:${playlists.length === 0}:${shown.length === 0}`
          }
          scrollFade
          className="-mx-1 flex h-[min(50vh,340px)] flex-col gap-1 overflow-y-auto px-1"
        >
          {playlists === null ? (
            <SkeletonRows count={4} />
          ) : playlists.length === 0 ? (
            <PickerNote
              icon={<PlaylistLine size={18} />}
              text={t("profile.picker.playlists_none")}
            />
          ) : shown.length === 0 ? (
            <PickerNote
              icon={<SearchLine size={18} />}
              text={t("common.no_results")}
            />
          ) : (
            shown.map((playlist) => {
              const index = picked.indexOf(playlist.id);
              const full = index < 0 && picked.length >= MAX_PINNED;
              const locked = !playlist.isPublic && index < 0;
              return (
                <PickerRow
                  key={playlist.id}
                  disabled={locked || full}
                  selected={index >= 0}
                  onClick={() => toggle(playlist.id)}
                  cover={
                    <Cover
                      url={playlist.coverUrls?.[0]}
                      icon={<PlaylistLine size={18} />}
                    />
                  }
                  title={playlist.title}
                  subtitle={
                    locked
                      ? t("profile.picker.playlist_private")
                      : t("profile.tracks", { count: playlist.trackCount ?? 0 })
                  }
                  trailing={
                    locked ? (
                      <LockLine
                        size={16}
                        className="shrink-0 text-text-tertiary"
                      />
                    ) : index >= 0 ? (
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-btn-primary-bg text-[12px] font-[700] text-btn-primary-text">
                        {index + 1}
                      </span>
                    ) : (
                      <span className="size-6 shrink-0 rounded-full border-2 border-border-alpha-33 transition-colors duration-150 group-enabled:group-hover:border-text-tertiary" />
                    )
                  }
                />
              );
            })
          )}
        </FadeSwap>
        <DialogActions>
          <DialogButton type="button" onClick={onClose}>
            {t("common.cancel")}
          </DialogButton>
          <DialogButton
            type="button"
            variant="primary"
            disabled={!isValidCount}
            onClick={() => {
              onPick(picked);
              onClose();
            }}
          >
            {t("profile.picker.pin")}
          </DialogButton>
        </DialogActions>
      </AutoHeight>
    </Dialog>
  );
}

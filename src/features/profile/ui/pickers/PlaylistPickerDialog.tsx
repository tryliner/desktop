import { useEffect, useState } from "react";
import { CheckLine, LockLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
import { cn } from "@/shared/lib";
import Dialog from "@/shared/ui/Dialog";
import { DialogActions, DialogButton, DialogHeader } from "@/shared/ui";

/** playlists one pinned module holds, as the api allows */
const MAX_PINNED = 4;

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

  // mounted per opening (see the caller), so the selection starts from `selected` each time
  useEffect(() => {
    if (!open) return;
    api
      .listPlaylists()
      .then((answer) => setPlaylists(answer.items))
      .catch(() => setPlaylists([]));
  }, [open]);

  const toggle = (id: string) =>
    setPicked((prev) =>
      prev.includes(id)
        ? prev.filter((p) => p !== id)
        : prev.length < MAX_PINNED
          ? [...prev, id]
          : prev,
    );

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
      maxWidth={420}
      zIndex={260}
      className="flex flex-col gap-3 p-4"
    >
      <DialogHeader
        title={t("profile.picker.playlists_title")}
        description={t("profile.picker.playlists_hint", { count: MAX_PINNED })}
      />
      <div className="flex max-h-[50vh] min-h-[140px] flex-col gap-1 overflow-y-auto">
        {playlists === null ? (
          <p className="m-auto animate-pulse py-8 text-body text-text-tertiary">
            {t("profile.picker.loading")}
          </p>
        ) : playlists.length === 0 ? (
          <p className="m-auto py-8 text-center text-body text-text-tertiary">
            {t("profile.picker.playlists_none")}
          </p>
        ) : (
          playlists.map((playlist) => {
            const index = picked.indexOf(playlist.id);
            const full = index < 0 && picked.length >= MAX_PINNED;
            const locked = !playlist.isPublic && index < 0;
            return (
              <button
                key={playlist.id}
                type="button"
                disabled={locked || full}
                onClick={() => toggle(playlist.id)}
                className={cn(
                  "flex w-full cursor-pointer items-center gap-2.5 rounded-item border-0 p-1.5 pr-3 text-left transition-colors duration-150 disabled:cursor-default",
                  index >= 0
                    ? "bg-fill-strong"
                    : "bg-transparent hover:bg-fill-hover",
                  (locked || full) && "opacity-50",
                )}
              >
                {playlist.coverUrls?.[0] ? (
                  <img
                    src={playlist.coverUrls[0]}
                    alt=""
                    draggable={false}
                    className="size-10 shrink-0 rounded-control object-cover"
                  />
                ) : (
                  <span className="size-10 shrink-0 rounded-control bg-fill" />
                )}
                <span className="flex min-w-0 flex-1 flex-col leading-tight">
                  <span className="truncate text-label font-[500] text-text-primary">
                    {playlist.title}
                  </span>
                  <span className="truncate text-caption text-text-secondary">
                    {locked
                      ? t("profile.picker.playlist_private")
                      : t("profile.tracks", {
                          count: playlist.trackCount ?? 0,
                        })}
                  </span>
                </span>
                {locked ? (
                  <LockLine size={16} className="shrink-0 text-text-tertiary" />
                ) : index >= 0 ? (
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-btn-primary-bg text-[12px] font-[700] text-btn-primary-text">
                    {index + 1}
                  </span>
                ) : (
                  <CheckLine size={16} className="shrink-0 opacity-0" />
                )}
              </button>
            );
          })
        )}
      </div>
      <DialogActions>
        <DialogButton type="button" onClick={onClose}>
          {t("common.cancel")}
        </DialogButton>
        <DialogButton
          type="button"
          variant="primary"
          onClick={() => {
            onPick(picked);
            onClose();
          }}
        >
          {t("profile.picker.pin")}
        </DialogButton>
      </DialogActions>
    </Dialog>
  );
}

import { useCallback, useEffect, useMemo, useState } from "react";
import { LockLine, PlaylistLine, SearchLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
import { usePlaylistVisibility } from "@/entities/playlist";
import { cn } from "@/shared/lib";
import { useSync } from "@/shared/realtime/useSync";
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
  const [confirming, setConfirming] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const { changeVisibility } = usePlaylistVisibility();

  // mounted per opening (see the caller), so the selection starts from `selected` each time
  const load = useCallback(
    () =>
      api
        .listPlaylists()
        .then((answer) => setPlaylists(answer.items))
        .catch(() => setPlaylists((current) => current ?? [])),
    [],
  );
  useEffect(() => {
    if (open) void load();
  }, [open, load]);
  useSync("playlists", () => (open ? load() : undefined));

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

  const privatePicked = useMemo(
    () =>
      picked
        .map((id) => playlists?.find((playlist) => playlist.id === id))
        .filter(
          (playlist): playlist is PickablePlaylist =>
            playlist !== undefined && !playlist.isPublic,
        ),
    [picked, playlists],
  );

  const finish = () => {
    onPick(picked);
    onClose();
  };

  const publishAndFinish = async () => {
    setPublishing(true);
    const results = await Promise.all(
      privatePicked.map((playlist) =>
        changeVisibility(playlist.id, true, { quiet: true }),
      ),
    );
    setPublishing(false);
    setConfirming(false);
    if (results.every(Boolean)) finish();
  };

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
              const empty = index < 0 && playlist.trackCount === 0;
              return (
                <PickerRow
                  key={playlist.id}
                  disabled={full || empty}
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
                    empty
                      ? t("profile.picker.playlist_empty")
                      : playlist.isPublic
                        ? t("profile.tracks", {
                            count: playlist.trackCount ?? 0,
                          })
                        : `${t("profile.picker.playlist_private")} · ${t("profile.tracks", { count: playlist.trackCount ?? 0 })}`
                  }
                  trailing={
                    empty ? (
                      <span className="flex size-6 shrink-0 items-center justify-center">
                        <LockLine size={16} className="text-text-tertiary" />
                      </span>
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
            onClick={() =>
              privatePicked.length > 0 ? setConfirming(true) : finish()
            }
          >
            {t("profile.picker.pin")}
          </DialogButton>
        </DialogActions>
      </AutoHeight>
      <Dialog
        open={confirming}
        onOpenChange={(next) =>
          !next && !publishing ? setConfirming(false) : undefined
        }
        maxWidth={400}
        zIndex={270}
      >
        <div className="flex flex-col px-[20px] pb-[20px]" role="alertdialog">
          <h2 className="m-0 text-[17px] font-[600] leading-[1.25] tracking-[-0.01em] text-text-primary">
            {t("profile.picker.publish_title")}
          </h2>
          <p className="m-0 mt-[6px] text-[13px] leading-[1.45] text-text-tertiary">
            {t("profile.picker.publish_body")}
          </p>
          <ul className="m-0 mt-[14px] flex list-none flex-col gap-1.5 p-0">
            {privatePicked.map((playlist) => (
              <li
                key={playlist.id}
                className="flex items-center gap-3 rounded-item bg-fill p-1.5"
              >
                <Cover
                  url={playlist.coverUrls?.[0]}
                  icon={<PlaylistLine size={18} />}
                  size={48}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
                  <span className="truncate text-label font-[600] text-text-primary">
                    {playlist.title}
                  </span>
                  <span className="truncate text-caption font-[500] text-text-secondary">
                    {t("profile.tracks", { count: playlist.trackCount ?? 0 })}
                  </span>
                </span>
                <span className="flex size-12 shrink-0 items-center justify-center">
                  <LockLine size={16} className="text-text-tertiary" />
                </span>
              </li>
            ))}
          </ul>
          <DialogActions className="mt-[20px] !flex-nowrap">
            <DialogButton
              type="button"
              className="!min-w-0 !flex-auto !px-[10px]"
              disabled={publishing}
              onClick={() => setConfirming(false)}
            >
              {t("common.cancel")}
            </DialogButton>
            <DialogButton
              type="button"
              variant="primary"
              className="!min-w-0 !flex-auto !px-[10px]"
              disabled={publishing}
              onClick={() => void publishAndFinish()}
            >
              {t("profile.picker.publish_confirm")}
            </DialogButton>
          </DialogActions>
        </div>
      </Dialog>
    </Dialog>
  );
}

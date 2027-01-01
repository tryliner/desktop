import { useCallback, useEffect, useMemo, useState } from "react";
import { Album2Line, SearchLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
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
import { MAX_SAVED_ALBUMS, MIN_SAVED_ALBUMS } from "../../api/profileModules";

const SEARCH_FROM = 8;

interface PickableAlbum {
  id: string;
  title: string;
  artist: string;
  coverUrl?: string;
}

interface AlbumPickerDialogProps {
  open: boolean;
  selected: string[];
  onClose: () => void;
  onPick: (albumIds: string[]) => void;
}

export default function AlbumPickerDialog({
  open,
  selected,
  onClose,
  onPick,
}: AlbumPickerDialogProps) {
  const { t } = useTranslation();
  const [albums, setAlbums] = useState<PickableAlbum[] | null>(null);
  const [picked, setPicked] = useState<string[]>(selected);
  const [filter, setFilter] = useState("");

  const load = useCallback(
    () =>
      api
        .listSavedCollections("albums")
        .then((answer) => {
          const items: PickableAlbum[] = answer.items.flatMap((item) =>
            item.snapshot
              ? [
                  {
                    id: item.id,
                    title: item.snapshot.title,
                    artist: item.snapshot.author ?? "",
                    coverUrl: item.snapshot.cover?.url,
                  },
                ]
              : [],
          );
          setAlbums(items);
          const validIds = new Set(items.map((album) => album.id));
          setPicked((prev) => prev.filter((id) => validIds.has(id)));
        })
        .catch(() => setAlbums((current) => current ?? [])),
    [],
  );
  useEffect(() => {
    if (open) void load();
  }, [open, load]);
  useSync("saved", (change) =>
    open && (!change?.kind || change.kind === "album") ? load() : undefined,
  );

  const shown = useMemo(() => {
    const wanted = filter.trim().toLowerCase();
    if (!albums || !wanted) return albums ?? [];
    return albums.filter(
      (album) =>
        album.title.toLowerCase().includes(wanted) ||
        album.artist.toLowerCase().includes(wanted),
    );
  }, [albums, filter]);

  const toggle = (id: string) =>
    setPicked((prev) =>
      prev.includes(id)
        ? prev.filter((p) => p !== id)
        : prev.length < MAX_SAVED_ALBUMS
          ? [...prev, id]
          : prev,
    );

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
          title={t("profile.picker.albums_title")}
          description={t("profile.picker.albums_hint", {
            min: MIN_SAVED_ALBUMS,
            count: MAX_SAVED_ALBUMS,
          })}
          trailing={
            <span
              className={cn(
                "flex h-7 items-center rounded-control px-2.5 text-body font-[600] tabular-nums transition-colors duration-150",
                picked.length >= MIN_SAVED_ALBUMS
                  ? "bg-btn-primary-bg text-btn-primary-text"
                  : "bg-fill text-text-tertiary",
              )}
            >
              {picked.length} / {MAX_SAVED_ALBUMS}
            </span>
          }
        />
        {albums && albums.length > SEARCH_FROM ? (
          <SearchField
            autoFocus
            value={filter}
            onChange={setFilter}
            placeholder={t("common.search")}
          />
        ) : null}
        <FadeSwap
          swapKey={
            albums === null
              ? "loading"
              : `ready:${albums.length === 0}:${shown.length === 0}`
          }
          scrollFade
          className="-mx-1 flex h-[min(50vh,340px)] flex-col gap-1 overflow-y-auto px-1"
        >
          {albums === null ? (
            <SkeletonRows count={4} />
          ) : albums.length === 0 ? (
            <PickerNote
              icon={<Album2Line size={18} />}
              text={t("profile.picker.albums_none")}
            />
          ) : shown.length === 0 ? (
            <PickerNote
              icon={<SearchLine size={18} />}
              text={t("common.no_results")}
            />
          ) : (
            shown.map((album) => {
              const index = picked.indexOf(album.id);
              const full = index < 0 && picked.length >= MAX_SAVED_ALBUMS;
              return (
                <PickerRow
                  key={album.id}
                  disabled={full}
                  selected={index >= 0}
                  onClick={() => toggle(album.id)}
                  cover={
                    <Cover
                      url={album.coverUrl}
                      icon={<Album2Line size={18} />}
                    />
                  }
                  title={album.title}
                  subtitle={album.artist}
                  trailing={
                    index >= 0 ? (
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
            disabled={picked.length < MIN_SAVED_ALBUMS}
            onClick={() => {
              onPick(picked);
              onClose();
            }}
          >
            {t("profile.picker.save_albums")}
          </DialogButton>
        </DialogActions>
      </AutoHeight>
    </Dialog>
  );
}

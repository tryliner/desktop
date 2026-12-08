import { useCallback, useRef, useState } from "react";
import { api, mediaUrl } from "@/shared/api";
import { showToast } from "@/shared/ui";
import { useTranslation } from "@/languages";
import {
  checkPickedFile,
  centerCropOf,
  loadImage,
  preloadImage,
  playlistCoverErrorKey,
  renderCover,
  uploadPlaylistCover,
} from "../lib/playlistCover";
import { notifyLibraryChanged } from "./notifyLibraryChanged";

export function usePlaylistCover(playlistId: string | null) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const fail = useCallback(
    (error: unknown) => {
      showToast(
        t(`playlist.cover.errors.${playlistCoverErrorKey(error)}`),
        "error",
      );
    },
    [t],
  );

  const upload = useCallback(
    async (picked: File) => {
      if (!playlistId) return;
      setBusy(true);
      try {
        const image = await loadImage(picked);
        const crop = centerCropOf(image.naturalWidth, image.naturalHeight);
        const blob = await renderCover(image, crop);
        const playlist = await uploadPlaylistCover(playlistId, blob);
        const ready = await preloadImage(mediaUrl(playlist.coverUrl ?? ""));
        notifyLibraryChanged();
        if (ready) showToast(t("playlist.cover.updated"), "success");
        else showToast(t("playlist.cover.unavailable"), "error");
      } catch (error) {
        fail(error);
      } finally {
        setBusy(false);
      }
    },
    [fail, playlistId, t],
  );

  const accept = useCallback(
    (picked: File | undefined) => {
      if (!picked) return;
      const problem = checkPickedFile(picked);
      if (problem) {
        showToast(t(`playlist.cover.errors.${problem}`), "error");
        return;
      }
      void upload(picked);
    },
    [t, upload],
  );

  const pick = useCallback(() => {
    if (!busy) inputRef.current?.click();
  }, [busy]);

  const remove = useCallback(async () => {
    if (!playlistId) return;
    try {
      await api.removePlaylistCover(playlistId);
      notifyLibraryChanged();
      showToast(t("playlist.cover.removed"), "success");
    } catch (error) {
      fail(error);
    }
  }, [fail, playlistId, t]);

  const dropProps = {
    onDragOver: (event: React.DragEvent) => {
      if (event.dataTransfer.types.includes("Files")) event.preventDefault();
    },
    onDrop: (event: React.DragEvent) => {
      if (busy) return;
      const dropped = event.dataTransfer.files[0];
      if (!dropped) return;
      event.preventDefault();
      accept(dropped);
    },
  };

  const elements = (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        hidden
        onChange={(event) => {
          accept(event.target.files?.[0]);
          event.target.value = "";
        }}
      />
    </>
  );

  return { pick, remove, busy, dropProps, elements };
}

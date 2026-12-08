import { useCallback, useRef, useState } from "react";
import { api, ApiError } from "@/shared/api";
import { showToast } from "@/shared/ui";
import { useTranslation } from "@/languages";
import { rememberCreatedPlaylist } from "@/entities/playlist";
import { notifyLibraryChanged } from "./notifyLibraryChanged";

export function useCopyPlaylist() {
  const { t } = useTranslation();
  const [isCopying, setIsCopying] = useState(false);
  const pending = useRef(false);

  const copyPlaylist = useCallback(
    async (id: string) => {
      if (pending.current) return;
      pending.current = true;
      setIsCopying(true);
      try {
        const copy = await api.copyPlaylist(id);
        rememberCreatedPlaylist(copy);
        showToast(t("playlist.saved_to_library"), "checkmark", {
          description: copy.title,
        });
        notifyLibraryChanged();
      } catch (err) {
        if (err instanceof ApiError && err.status < 500) {
          showToast(t("playlist.save_failed"), "error");
          notifyLibraryChanged();
        }
      } finally {
        pending.current = false;
        setIsCopying(false);
      }
    },
    [t],
  );

  return { copyPlaylist, isCopying };
}

import type { StoreApi, UseBoundStore } from "zustand";
import { api } from "@/shared/api";
import { showToast } from "@/shared/ui";
import { createTranslatorSync, getStoredLocale } from "@/languages";
import { refreshLibrary } from "@/shared/cache/libraryCache";
import { refreshPlaylistMembership } from "@/entities/playlist";
import type { ActiveImportState } from "./importStore";

export function watchPendingTrackAfterImport(
  store: UseBoundStore<StoreApi<ActiveImportState>>,
): void {
  let lastHandledJobId: string | null = null;

  store.subscribe((state) => {
    const { job, pendingTrack } = state;
    if (!job || job.status !== "completed" || !job.playlistId || !pendingTrack)
      return;
    if (job.id === lastHandledJobId) return;
    lastHandledJobId = job.id;
    const playlistId = job.playlistId;

    store.setState({ pendingTrack: null });

    void (async () => {
      const translate = createTranslatorSync(getStoredLocale());
      try {
        const { added, duplicates } = await api.addPlaylistTrack(
          playlistId,
          pendingTrack.id,
        );
        if (duplicates > 0) {
          showToast(translate("common.track_already_in_playlist"), "error", {
            description: pendingTrack.title || undefined,
          });
          return;
        }
        if (added === 0) throw new Error("track was rejected");
        await refreshPlaylistMembership(playlistId);
        refreshLibrary();
        showToast(translate("common.added_to_playlist"), "checkmark", {
          description: pendingTrack.title || undefined,
        });
      } catch {
        showToast(translate("common.failed_add_playlist"), "error");
      }
    })();
  });
}

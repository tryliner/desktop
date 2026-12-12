import { useCallback } from "react";
import { api, ApiError } from "@/shared/api";
import { showToast } from "@/shared/ui";
import { useTranslation } from "@/languages";
import { openShare } from "@/shared/share/shareStore";
import { applyPlaylistVisibility } from "@/entities/playlist";
import { refreshLibrary } from "@/shared/cache/libraryCache";

export function usePlaylistVisibility() {
  const { t } = useTranslation();

  const changeVisibility = useCallback(
    async (
      id: string,
      isPublic: boolean,
      options: { quiet?: boolean } = {},
    ): Promise<boolean> => {
      applyPlaylistVisibility(id, isPublic);
      try {
        const playlist = await api.setPlaylistVisibility(id, isPublic);
        applyPlaylistVisibility(id, playlist.isPublic);
        refreshLibrary();
        if (!options.quiet) {
          showToast(
            t(
              playlist.isPublic
                ? "playlist.made_public"
                : "playlist.made_private",
            ),
            "checkmark",
          );
        }
        return true;
      } catch (err) {
        applyPlaylistVisibility(id, !isPublic);
        if (err instanceof ApiError && err.status < 500) {
          showToast(t("playlist.visibility_failed"), "error");
        }
        return false;
      }
    },
    [t],
  );

  const sharePlaylist = useCallback(
    (
      id: string,
      isPublic: boolean | undefined,
      title?: string,
      coverUrl?: string,
    ) => {
      const copy = () =>
        openShare({
          kind: "playlist",
          itemId: id,
          title: title ?? "",
          artworkUrl: coverUrl,
        });
      if (isPublic) {
        copy();
        return;
      }
      showToast(t("playlist.share_private"), "info", {
        id: `playlist-share-private-${id}`,
        description: title || undefined,
        action: {
          label: t("playlist.make_public"),
          onClick: () =>
            void changeVisibility(id, true, { quiet: true }).then(
              (done) => done && copy(),
            ),
        },
      });
    },
    [changeVisibility, t],
  );

  return { changeVisibility, sharePlaylist };
}

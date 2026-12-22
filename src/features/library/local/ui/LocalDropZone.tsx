import { useCallback, useMemo } from "react";
import { useLocation } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { showToast } from "@/shared/ui";
import { usePlaylistsList } from "../../hooks/usePlaylists";
import { useMixedPlaylistsStore } from "../store/mixedPlaylistsStore";
import { isAudioFile, useAudioFileDrop } from "../hooks/useAudioFileDrop";
import { useLocalImport } from "../hooks/useLocalImport";
import LocalDropStack from "./LocalDropStack";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function LocalDropZone() {
  const { t } = useTranslation();
  const location = useLocation();
  const { importFiles } = useLocalImport();
  const { data: playlistsData } = usePlaylistsList();

  const activePlaylist = useMemo(() => {
    if (location.pathname !== "/library/playlist") return null;
    const params = new URLSearchParams(location.search);
    const id = params.get("id");
    if (!id || id === "likes") return null;
    const decoded = decodeURIComponent(id);
    return playlistsData?.playlists.find((p) => p.id === decoded) ?? null;
  }, [location.pathname, location.search, playlistsData?.playlists]);

  const activePlaylistId = activePlaylist?.id ?? null;
  const activePlaylistTitle = activePlaylist?.title ?? null;

  const handleDrop = useCallback(
    async (files: File[]) => {
      const audio = files.filter(isAudioFile);
      if (audio.length === 0) {
        if (files.length > 0)
          showToast(t("library.local.unsupported"), "error");
        return;
      }

      if (activePlaylistId && window.linerElectron) {
        const paths = audio
          .map((file) => window.linerElectron!.pathForFile(file))
          .filter(Boolean);
        if (paths.length === 0) return;
        const result = await useMixedPlaylistsStore
          .getState()
          .importPaths(activePlaylistId, paths);
        if (!result) return;
        if (result.added.length > 0) {
          showToast(
            t("playlist.local.imported_to_playlist", {
              count: result.added.length,
            }),
            "checkmark",
            {
              description: activePlaylistTitle ?? undefined,
            },
          );
        } else if (result.duplicates > 0 && result.failed.length === 0) {
          showToast(t("library.local.already_added"), "info", {
            description: activePlaylistTitle ?? undefined,
          });
        }
        if (result.failed.length > 0) {
          showToast(
            t("library.local.import_failed", { count: result.failed.length }),
            "error",
            { description: result.failed.slice(0, 3).join(", ") },
          );
        }
        return;
      }

      void importFiles(audio);
    },
    [activePlaylistId, activePlaylistTitle, importFiles, t],
  );

  const { dragging, fileCount } = useAudioFileDrop((files) => {
    void handleDrop(files);
  });

  if (!window.linerElectron) return null;

  return (
    <AnimatePresence>
      {dragging && (
        <motion.div
          key="local-drop-zone"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="pointer-events-none fixed inset-0 z-[9998] flex items-center justify-center bg-black/45 backdrop-blur-2xl backdrop-saturate-150"
        >
          <motion.div
            initial={{ opacity: 0, scale: 1.015 }}
            animate={{ opacity: [0.55, 1, 0.55], scale: 1 }}
            transition={{
              opacity: { duration: 1.8, repeat: Infinity, ease: "easeInOut" },
              scale: { duration: 0.3, ease: EASE },
            }}
            className="absolute inset-[10px] rounded-[18px] ring-2 ring-white/20"
          />
          <motion.div
            initial={{ y: 12, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 8, opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="flex flex-col items-center gap-[22px] text-center"
          >
            <LocalDropStack fileCount={fileCount} />
            <div className="flex flex-col items-center gap-[6px]">
              <p className="m-0 text-[22px] font-[600] tracking-[-0.01em] text-white">
                {activePlaylistId
                  ? t("playlist.local.drop_title", {
                      playlist:
                        activePlaylistTitle || t("playlist.untitled_playlist"),
                    })
                  : t("library.local.drop_title")}
              </p>
              <p className="m-0 text-[13.5px] text-white/60">
                {activePlaylistId
                  ? t("playlist.local.drop_subtitle")
                  : t("library.local.drop_subtitle")}
              </p>
            </div>
            {fileCount > 0 && (
              <span className="rounded-full bg-white/10 px-[12px] py-[5px] text-[12.5px] font-[500] text-white/85">
                {t("library.local.drop_count", { count: fileCount })}
              </span>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

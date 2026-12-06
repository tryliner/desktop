import { create } from "zustand";
import type { UpdateInfo, UpdateDownloadProgress } from "@/../electron/preload";

export type UpdaterStatus =
  "idle" | "checking" | "available" | "downloading" | "downloaded" | "error";

export interface UpdaterState {
  status: UpdaterStatus;
  updateInfo: UpdateInfo | null;
  isDialogOpen: boolean;
  downloadProgress: UpdateDownloadProgress | null;
  error: string | null;
  dismissedVersion: string | null;

  // actions
  checkForUpdates: () => Promise<void>;
  skipUpdate: () => void;
  openDialog: () => void;
  startDownload: () => Promise<void>;
  installUpdate: () => Promise<void>;
  reset: () => void;
  initUpdaterListeners: () => () => void;
}

function messageOf(err: unknown, fallback: string): string {
  return (err instanceof Error && err.message) || fallback;
}

export const useUpdaterStore = create<UpdaterState>((set, get) => ({
  status: "idle",
  updateInfo: null,
  isDialogOpen: false,
  downloadProgress: null,
  error: null,
  dismissedVersion: null,

  checkForUpdates: async () => {
    const electron = window.linerElectron;
    if (!electron?.checkForUpdates) return;

    set({ status: "checking", error: null });
    try {
      const res = await electron.checkForUpdates();
      if (res.available && res.version) {
        const info: UpdateInfo = {
          version: res.version,
          releaseNotes: res.releaseNotes,
        };
        const isDismissed = get().dismissedVersion === res.version;
        set({
          status: "available",
          updateInfo: info,
          isDialogOpen: !isDismissed,
          error: null,
        });
      } else {
        set({ status: "idle", error: res.error || null });
      }
    } catch (err) {
      set({
        status: "error",
        error: messageOf(err, "Failed to check for updates"),
      });
    }
  },

  skipUpdate: () => {
    const version = get().updateInfo?.version ?? null;
    set({ isDialogOpen: false, dismissedVersion: version });
  },

  openDialog: () => {
    if (get().updateInfo) {
      set({ isDialogOpen: true });
    }
  },

  startDownload: async () => {
    const electron = window.linerElectron;
    if (!electron?.downloadUpdate) return;

    set({ isDialogOpen: false, status: "downloading", error: null });
    try {
      const res = await electron.downloadUpdate();
      if (!res.success && res.error) {
        set({ status: "error", error: res.error });
      }
    } catch (err) {
      set({ status: "error", error: messageOf(err, "Download failed") });
    }
  },

  installUpdate: async () => {
    const electron = window.linerElectron;
    if (!electron?.quitAndInstall) return;
    try {
      await electron.quitAndInstall();
    } catch (err) {
      set({ status: "error", error: messageOf(err, "Installation failed") });
    }
  },

  reset: () => {
    set({
      status: "idle",
      updateInfo: null,
      isDialogOpen: false,
      downloadProgress: null,
      error: null,
    });
  },

  initUpdaterListeners: () => {
    const electron = window.linerElectron;
    if (!electron) return () => {};

    const unsubAvailable = electron.onUpdateAvailable?.((info) => {
      const isDismissed = get().dismissedVersion === info.version;
      set({
        status: "available",
        updateInfo: info,
        isDialogOpen: !isDismissed,
        error: null,
      });
    });

    const unsubProgress = electron.onUpdateDownloadProgress?.((progress) => {
      set({
        status: "downloading",
        downloadProgress: progress,
      });
    });

    const unsubDownloaded = electron.onUpdateDownloaded?.((info) => {
      set({
        status: "downloaded",
        updateInfo: {
          version: info.version,
          ...get().updateInfo,
        },
      });
    });

    const unsubError = electron.onUpdateError?.((err) => {
      set({
        status: "error",
        error: err.message,
      });
    });

    return () => {
      unsubAvailable?.();
      unsubProgress?.();
      unsubDownloaded?.();
      unsubError?.();
    };
  },
}));

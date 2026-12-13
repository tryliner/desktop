import { create } from "zustand";
import type { UpdateInfo, UpdateDownloadProgress } from "../contracts";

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
  offerUpdate: (info: UpdateInfo) => void;
  skipUpdate: () => void;
  openDialog: () => void;
  startDownload: () => void;
  reportProgress: (progress: UpdateDownloadProgress) => void;
  markDownloaded: (version: string) => void;
  fail: (message: string) => void;
  reset: () => void;
}

export const useUpdaterStore = create<UpdaterState>((set, get) => ({
  status: "idle",
  updateInfo: null,
  isDialogOpen: false,
  downloadProgress: null,
  error: null,
  dismissedVersion: null,

  offerUpdate: (info) => {
    const isDismissed = get().dismissedVersion === info.version;
    set({
      status: "available",
      updateInfo: info,
      isDialogOpen: !isDismissed,
      error: null,
    });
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

  startDownload: () => {
    set({ isDialogOpen: false, status: "downloading", error: null });
  },

  reportProgress: (progress) => {
    set({ status: "downloading", downloadProgress: progress });
  },

  markDownloaded: (version) => {
    set({
      status: "downloaded",
      updateInfo: { version, ...get().updateInfo },
    });
  },

  fail: (message) => {
    set({ status: "error", error: message });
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
}));

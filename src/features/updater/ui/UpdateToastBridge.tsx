import { useEffect } from "react";
import { useToast } from "@/shared/ui";
import { useTranslation } from "@/languages";
import { useUpdaterStore } from "../store/updaterStore";

interface UpdateToastBridgeProps {
  onInstall?: () => void;
}

export default function UpdateToastBridge({
  onInstall,
}: UpdateToastBridgeProps) {
  const { toast, dismiss } = useToast();
  const { t } = useTranslation();

  const status = useUpdaterStore((state) => state.status);
  const updateInfo = useUpdaterStore((state) => state.updateInfo);
  const downloadProgress = useUpdaterStore((state) => state.downloadProgress);
  const error = useUpdaterStore((state) => state.error);
  const reset = useUpdaterStore((state) => state.reset);
  useEffect(() => {
    const TOAST_ID = "app-update-card";

    if (status === "downloading") {
      const version = updateInfo?.version ? `v${updateInfo.version}` : "";
      let desc = version;
      if (downloadProgress && downloadProgress.total > 0) {
        const currentMb = (
          downloadProgress.transferred /
          (1024 * 1024)
        ).toFixed(1);
        const totalMb = (downloadProgress.total / (1024 * 1024)).toFixed(1);
        desc = `${version ? `${version} · ` : ""}${downloadProgress.percent}% (${currentMb} / ${totalMb} MB)`;
      }

      toast(t("updater.downloading_title") || "Downloading update…", "loader", {
        id: TOAST_ID,
        description: desc,
        duration: 999999,
        onDismiss: reset,
      });
      return;
    }

    if (status === "downloaded") {
      toast(t("updater.downloaded_title") || "Update downloaded", "checkmark", {
        id: TOAST_ID,
        description:
          t("updater.downloaded_desc", {
            version: updateInfo?.version || "",
          }) || "Restart Liner to complete installation.",
        duration: 999999,
        action: onInstall
          ? {
              label: t("updater.install_button") || "Install",
              onClick: onInstall,
            }
          : undefined,
        onDismiss: reset,
      });
      return;
    }

    if (status === "error" && error) {
      toast(t("updater.error_title") || "Update failed", "error", {
        id: TOAST_ID,
        description: error,
        duration: 6000,
        onDismiss: reset,
      });
      return;
    }

    if (status === "idle" || status === "checking" || status === "available") {
      dismiss(TOAST_ID);
    }
  }, [
    status,
    updateInfo,
    downloadProgress,
    error,
    toast,
    dismiss,
    t,
    onInstall,
    reset,
  ]);

  return null;
}

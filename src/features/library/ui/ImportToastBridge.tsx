import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
import type { ToastBridgeProps } from "@/shared/ui";
import { useImportStore } from "../store/importStore";
import { useModalStore } from "@/shared/library/modalStore";

function useSafeTranslation() {
  try {
    return useTranslation();
  } catch {
    return {
      t: (key: string, params?: Record<string, string | number>) => {
        let text = key;
        if (params) {
          for (const [k, v] of Object.entries(params)) {
            text = text.replace(`{${k}}`, String(v));
          }
        }
        return text;
      },
    };
  }
}

export function ImportToastBridge({ onToast, onDismiss }: ToastBridgeProps) {
  const { t } = useSafeTranslation();
  const navigate = useNavigate();
  const job = useImportStore((state) => state.job);
  const reset = useImportStore((state) => state.reset);
  const openImportReview = useModalStore((state) => state.openImportReview);
  const isReviewOpen = useModalStore((state) => state.importReviewOpen);

  const [dismissedQueuedId, setDismissedQueuedId] = useState<string | null>(
    null,
  );
  const [dismissedProgressId, setDismissedProgressId] = useState<string | null>(
    null,
  );
  const [openingReview, setOpeningReview] = useState(false);

  const handleOpenReview = useCallback(async () => {
    if (!job || openingReview) return;
    setOpeningReview(true);
    try {
      const { reviewItems, approvedTracks } = useImportStore.getState();
      if (reviewItems && reviewItems.length > 0) {
        openImportReview(job.id, reviewItems, approvedTracks ?? undefined);
        return;
      }
      const res = await api.getPlaylistImportReview(job.id);
      openImportReview(job.id, res.items, approvedTracks ?? undefined);
    } catch {
      const { reviewItems, approvedTracks } = useImportStore.getState();
      openImportReview(
        job.id,
        reviewItems ?? undefined,
        approvedTracks ?? undefined,
      );
    } finally {
      setOpeningReview(false);
    }
  }, [job, openingReview, openImportReview]);

  const shouldShow =
    Boolean(job) &&
    !(job?.status === "queued" && dismissedQueuedId === job.id) &&
    !(job?.status === "running" && dismissedProgressId === job.id) &&
    !(job?.status === "awaiting_decision" && isReviewOpen);

  const isQueued = job?.status === "queued";
  const isRunning = job?.status === "running";
  const isAwaiting = job?.status === "awaiting_decision";
  const isFinalizing = job?.status === "finalizing";
  const isCompleted = job?.status === "completed";
  const isFailed = job?.status === "failed";

  const getSubtitle = useCallback(() => {
    if (!job) return "";
    if (isFailed) {
      if (job.error?.code === "NO_MATCHES") return t("import.error_no_matches");
      return job.error?.message || t("import.status_failed_sub");
    }
    if (isQueued) {
      return t("import.status_queued_sub");
    }
    if (isRunning) {
      if (job.result?.total) {
        return t("import.status_running_progress", {
          count: job.result.imported ?? 0,
          total: job.result.total,
        });
      }
      return t("import.status_searching_sub");
    }
    if (isAwaiting) return t("import.status_awaiting_sub");
    if (isFinalizing) return t("import.status_finalizing_sub");
    if (isCompleted) {
      if (job.result?.overLimit) {
        return t("import.status_completed_over_limit", {
          added: job.result.imported,
          left: job.result.overLimit,
        });
      }
      if (job.result?.imported) {
        return t("import.status_completed_sub", {
          count: job.result.imported,
          total: job.result.total || job.result.imported,
        });
      }
      return t("import.status_completed_sub_empty");
    }
    return "";
  }, [
    job,
    isFailed,
    isQueued,
    isRunning,
    isAwaiting,
    isFinalizing,
    isCompleted,
    t,
  ]);

  const getTitle = useCallback(() => {
    if (isQueued) {
      return t("import.status_queued");
    }
    if (isRunning) return t("import.status_running");
    if (isAwaiting) return t("import.status_awaiting_decision");
    if (isFinalizing) return t("import.status_finalizing");
    if (isCompleted) return t("import.status_completed");
    return t("import.status_failed");
  }, [isQueued, isRunning, isAwaiting, isFinalizing, isCompleted, t]);

  useEffect(() => {
    if (!shouldShow || !job) {
      onDismiss("import-job-card");
      return;
    }

    const title = getTitle();
    const subtitle = getSubtitle();

    if (isQueued) {
      onToast(title, "loader", {
        id: "import-job-card",
        description: subtitle,
        duration: 999999,
        onDismiss: () => setDismissedQueuedId(job.id),
      });
      return;
    }

    if (isRunning || isFinalizing) {
      onToast(title, "loader", {
        id: "import-job-card",
        description: subtitle,
        duration: 999999,
        onDismiss: () => setDismissedProgressId(job.id),
      });
      return;
    }

    if (isAwaiting) {
      onToast(title, "info", {
        id: "import-job-card",
        description: subtitle,
        duration: 999999,
        action: {
          label: t("import.review_action"),
          onClick: () => void handleOpenReview(),
        },
        onDismiss: () => {
          setDismissedProgressId(job.id);
        },
      });
      return;
    }

    if (isCompleted) {
      onToast(title, "checkmark", {
        id: "import-job-card",
        description: subtitle,
        duration: 5000,
        action: job.playlistId
          ? {
              label: t("import.view_playlist"),
              onClick: () => {
                navigate(
                  `/library/playlist?id=${encodeURIComponent(job.playlistId!)}`,
                );
                reset();
              },
            }
          : undefined,
        onDismiss: reset,
      });
      return;
    }

    if (isFailed) {
      onToast(title, "error", {
        id: "import-job-card",
        description: subtitle,
        duration: 7000,
        onDismiss: reset,
      });
    }
  }, [
    shouldShow,
    job,
    job?.status,
    job?.result?.imported,
    job?.result?.total,
    isQueued,
    isRunning,
    isAwaiting,
    isFinalizing,
    isCompleted,
    isFailed,
    getTitle,
    getSubtitle,
    handleOpenReview,
    navigate,
    onDismiss,
    onToast,
    reset,
    t,
  ]);

  return null;
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useMotionValue } from "framer-motion";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
import { useImportStore } from "@/features/library/store/importStore";
import { useModalStore } from "@/features/library/store/modalStore";
import ScrollableText from "./ScrollableText";

export type ToastVariant =
  "success" | "error" | "info" | "loading" | "checkmark" | "loader";

export interface ToastAction {
  label: string;
  onClick: () => void;
  icon?: React.ReactNode;
}

export interface ToastOptions {
  id?: string | number;
  duration?: number;
  description?: string;
  action?: ToastAction;
  button?: ToastAction;
  icon?: React.ReactNode | "checkmark" | "loader" | "info" | "error";
  onClick?: () => void;
  onDismiss?: () => void;
  inSettings?: boolean;
}

interface Toast {
  id: string | number;
  message: string;
  variant: ToastVariant;
  duration: number;
  description?: string;
  action?: ToastAction;
  button?: ToastAction;
  icon?: React.ReactNode | "checkmark" | "loader" | "info" | "error";
  onClick?: () => void;
  onDismiss?: () => void;
  inSettings?: boolean;
}

export interface ToastCallable {
  (
    message: string,
    variantOrOptions?: ToastVariant | ToastOptions,
    options?: ToastOptions,
  ): void;
  success: (message: string, options?: ToastOptions) => void;
  checkmark: (message: string, options?: ToastOptions) => void;
  loader: (message: string, options?: ToastOptions) => void;
  loading: (message: string, options?: ToastOptions) => void;
  error: (message: string, options?: ToastOptions) => void;
  info: (message: string, options?: ToastOptions) => void;
}

interface ToastContextValue {
  toast: ToastCallable;
  dismiss: (id: string | number) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

function normalizeToastArgs(
  variantOrOptions?: ToastVariant | ToastOptions,
  maybeOptions?: ToastOptions,
): { variant: ToastVariant; options?: ToastOptions } {
  if (typeof variantOrOptions === "string") {
    return { variant: variantOrOptions, options: maybeOptions };
  }
  if (variantOrOptions && typeof variantOrOptions === "object") {
    const opts = variantOrOptions;
    let variant: ToastVariant = "info";
    if (
      opts.icon === "checkmark" ||
      opts.icon === "loader" ||
      opts.icon === "info" ||
      opts.icon === "error"
    ) {
      variant = opts.icon as ToastVariant;
    }
    return { variant, options: opts };
  }
  return { variant: "info", options: maybeOptions };
}

export function showToast(
  message: string,
  variantOrOptions?: ToastVariant | ToastOptions,
  maybeOptions?: ToastOptions,
) {
  if (typeof window === "undefined") return;
  const { variant, options } = normalizeToastArgs(
    variantOrOptions,
    maybeOptions,
  );
  window.dispatchEvent(
    new CustomEvent("liner:toast", {
      detail: { message, variant, options },
    }),
  );
}

export function dismissToast(id: string | number) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent("liner:toast-dismiss", {
      detail: { id },
    }),
  );
}

showToast.dismiss = dismissToast;
showToast.success = (message: string, options?: ToastOptions) =>
  showToast(message, "success", options);
showToast.checkmark = (message: string, options?: ToastOptions) =>
  showToast(message, "checkmark", options);
showToast.loader = (message: string, options?: ToastOptions) =>
  showToast(message, "loader", options);
showToast.loading = (message: string, options?: ToastOptions) =>
  showToast(message, "loading", options);
showToast.error = (message: string, options?: ToastOptions) =>
  showToast(message, "error", options);
showToast.info = (message: string, options?: ToastOptions) =>
  showToast(message, "info", options);

const DURATION = 3000;

/** A duration that never runs out: the toast stays until it is closed. */
export const TOAST_PERSISTENT = 999999;

const MAX_BATCH_SIZE = 6;

/** Over the limit the oldest timed toasts go; the ones that stay until closed are never dropped. */
function trimDeck(list: Toast[]): Toast[] {
  const next = [...list];
  for (let i = next.length - 1; i >= 0 && next.length > MAX_BATCH_SIZE; i--) {
    if (next[i]!.duration < TOAST_PERSISTENT) next.splice(i, 1);
  }
  return next;
}
const SWIPE_DISMISS_OFFSET_Y = -12;
const SWIPE_DISMISS_VELOCITY_Y = -120;

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M20 6L9 17l-5-5"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ErrorIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <path
        d="M18 6L6 18M6 6l12 12"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function InfoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
      <path
        d="M12 11v5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="12" cy="7.8" r="1.3" fill="currentColor" />
    </svg>
  );
}

function SpinnerIcon() {
  return (
    <svg
      className="animate-spin"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
    >
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="3"
      ></circle>
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      ></path>
    </svg>
  );
}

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

export { ScrollableText };

function ImportToastBridge({
  onToast,
  onDismiss,
}: {
  onToast: (
    message: string,
    variantOrOptions?: ToastVariant | ToastOptions,
    options?: ToastOptions,
  ) => void;
  onDismiss: (id: string | number) => void;
}) {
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

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const idRef = useRef(0);

  const remove = useCallback((id: string | number) => {
    setToasts((current) => {
      if (!current.some((t) => t.id === id)) return current;
      return current.filter((t) => t.id !== id);
    });
  }, []);

  const toastCore = useCallback(
    (
      message: string,
      variantOrOptions?: ToastVariant | ToastOptions,
      maybeOptions?: ToastOptions,
    ) => {
      const { variant, options } = normalizeToastArgs(
        variantOrOptions,
        maybeOptions,
      );
      const id = options?.id ?? ++idRef.current;
      const isLoader =
        variant === "loading" ||
        variant === "loader" ||
        options?.icon === "loader";
      const duration = options?.duration ?? (isLoader ? 999999 : DURATION);
      const inSettings =
        options?.inSettings ?? Boolean(useModalStore.getState().settingsOpen);

      setToasts((current) => {
        const idx = current.findIndex((t) => t.id === id);
        const item: Toast = {
          id,
          message,
          variant,
          duration,
          description: options?.description,
          action: options?.action ?? options?.button,
          button: options?.button ?? options?.action,
          icon: options?.icon,
          onClick: options?.onClick,
          onDismiss: options?.onDismiss,
          inSettings,
        };
        if (idx >= 0) {
          const prev = current[idx];
          if (
            prev.message === item.message &&
            prev.description === item.description &&
            prev.variant === item.variant &&
            prev.duration === item.duration &&
            prev.action?.label === item.action?.label &&
            Boolean(prev.onClick) === Boolean(item.onClick)
          ) {
            return current;
          }
          const next = [...current];
          next[idx] = {
            ...item,
            inSettings: current[idx].inSettings ?? item.inSettings,
          };
          return next;
        }
        return trimDeck([item, ...current]);
      });
    },
    [],
  );

  const toastCallable = useMemo(() => {
    const fn = (
      message: string,
      variantOrOptions?: ToastVariant | ToastOptions,
      options?: ToastOptions,
    ) => toastCore(message, variantOrOptions, options);
    fn.success = (msg: string, opts?: ToastOptions) =>
      toastCore(msg, "success", opts);
    fn.checkmark = (msg: string, opts?: ToastOptions) =>
      toastCore(msg, "checkmark", opts);
    fn.loader = (msg: string, opts?: ToastOptions) =>
      toastCore(msg, "loader", opts);
    fn.loading = (msg: string, opts?: ToastOptions) =>
      toastCore(msg, "loading", opts);
    fn.error = (msg: string, opts?: ToastOptions) =>
      toastCore(msg, "error", opts);
    fn.info = (msg: string, opts?: ToastOptions) =>
      toastCore(msg, "info", opts);
    return fn as ToastCallable;
  }, [toastCore]);

  useEffect(() => {
    const handleCustomToast = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          message: string;
          variant?: ToastVariant;
          options?: ToastOptions;
        }>
      ).detail;
      if (detail && detail.message) {
        toastCore(detail.message, detail.variant, detail.options);
      }
    };
    window.addEventListener("liner:toast", handleCustomToast);
    return () => window.removeEventListener("liner:toast", handleCustomToast);
  }, [toastCore]);

  useEffect(() => {
    const handleDismissToast = (e: Event) => {
      const detail = (e as CustomEvent<{ id: string | number }>).detail;
      if (detail && detail.id !== undefined) {
        remove(detail.id);
      }
    };
    window.addEventListener("liner:toast-dismiss", handleDismissToast);
    return () =>
      window.removeEventListener("liner:toast-dismiss", handleDismissToast);
  }, [remove]);

  const visibleToasts = toasts.slice(0, 3);
  const [activeCardWidth, setActiveCardWidth] = useState<number | null>(null);
  const [activeCardHeight, setActiveCardHeight] = useState<number | null>(null);

  const handleMeasureActive = useCallback((w: number, h: number) => {
    if (w > 0) setActiveCardWidth((prev) => (prev === w ? prev : w));
    if (h > 0) setActiveCardHeight((prev) => (prev === h ? prev : h));
  }, []);

  const [deckHovered, setDeckHovered] = useState(false);

  const topToast = toasts.length > 0 ? toasts[0] : null;
  const topId = topToast?.id;
  const topDuration = topToast?.duration ?? 0;

  // the oldest toast that runs out goes first; toasts that stay until closed never hold it up
  let bottomToast: Toast | null = null;
  let timedCount = 0;
  for (let i = toasts.length - 1; i >= 0; i--) {
    if (toasts[i]!.duration < TOAST_PERSISTENT) {
      timedCount++;
      bottomToast ??= toasts[i]!;
    }
  }
  const bottomId = bottomToast?.id;
  const bottomDuration = bottomToast?.duration ?? 0;

  const targetTimeRef = useRef<number | null>(null);
  const lastTopIdRef = useRef<string | number | null>(null);
  const pausedRemainingRef = useRef<number | null>(null);

  if (lastTopIdRef.current !== topId) {
    lastTopIdRef.current = topId ?? null;
    if (topToast && topDuration < 999999) {
      targetTimeRef.current = Date.now() + topDuration;
      pausedRemainingRef.current = null;
    } else if (!topToast) {
      targetTimeRef.current = null;
      pausedRemainingRef.current = null;
    }
  }

  useEffect(() => {
    if (deckHovered) {
      if (targetTimeRef.current !== null) {
        pausedRemainingRef.current = Math.max(
          0,
          targetTimeRef.current - Date.now(),
        );
      }
    } else {
      if (pausedRemainingRef.current !== null) {
        targetTimeRef.current = Date.now() + pausedRemainingRef.current;
        pausedRemainingRef.current = null;
      }
    }
  }, [deckHovered]);

  const isPipelinePaused = deckHovered || !bottomToast;

  useEffect(() => {
    if (isPipelinePaused || !bottomToast) return;
    const expiring = bottomToast;

    let delay = bottomDuration;
    if (targetTimeRef.current !== null && timedCount > 0) {
      const remainingTotal = Math.max(50, targetTimeRef.current - Date.now());
      delay = Math.max(50, Math.round(remainingTotal / timedCount));
    }

    const timer = setTimeout(() => {
      expiring.onDismiss?.();
      remove(expiring.id);
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [
    isPipelinePaused,
    bottomId,
    bottomDuration,
    bottomToast,
    timedCount,
    topId,
    remove,
  ]);

  return (
    <ToastContext.Provider value={{ toast: toastCallable, dismiss: remove }}>
      {children}
      <div
        data-toast
        className="fixed top-[44px] left-1/2 -translate-x-1/2 z-[9999] pointer-events-none"
      >
        {/* every card sits in the one grid cell, so a leaving card never moves the others and can
            finish its exit in place; popping it out (popLayout) placed the last one against a deck
            that had already collapsed to nothing, and it jumped back into view before leaving */}
        <div className="relative grid grid-cols-1 grid-rows-1 items-start justify-items-center">
          <AnimatePresence>
            {visibleToasts.map((item, index) => (
              <NotificationCard
                key={item.id}
                item={item}
                index={index}
                isTop={index === 0}
                activeCardWidth={activeCardWidth}
                activeCardHeight={activeCardHeight}
                onDeckHover={setDeckHovered}
                onMeasureActive={handleMeasureActive}
                onDismiss={() => remove(item.id)}
              />
            ))}
          </AnimatePresence>
        </div>
      </div>
      <ImportToastBridge onToast={toastCore} onDismiss={remove} />
    </ToastContext.Provider>
  );
}

function NotificationCard({
  item,
  index,
  isTop,
  activeCardWidth,
  activeCardHeight,
  onDeckHover,
  onMeasureActive,
  onDismiss,
}: {
  item: Toast;
  index: number;
  isTop: boolean;
  activeCardWidth: number | null;
  activeCardHeight: number | null;
  onDeckHover?: (hovered: boolean) => void;
  onMeasureActive: (w: number, h: number) => void;
  onDismiss: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const didDragRef = useRef(false);
  // shared by the deck animation and the swipe, so a swipe can stop the drag's spring-back
  const y = useMotionValue(0);

  useLayoutEffect(() => {
    if (!isTop || !cardRef.current) return;
    const el = cardRef.current;
    if (el.offsetWidth > 0 || el.offsetHeight > 0) {
      onMeasureActive(el.offsetWidth, el.offsetHeight);
    }
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      if (
        cardRef.current &&
        (cardRef.current.offsetWidth > 0 || cardRef.current.offsetHeight > 0)
      ) {
        onMeasureActive(
          cardRef.current.offsetWidth,
          cardRef.current.offsetHeight,
        );
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [isTop, onMeasureActive]);

  const dismiss = useCallback(() => {
    item.onDismiss?.();
    onDismiss();
  }, [item, onDismiss]);

  const shiftY = item.inSettings ? -19 : 0;
  const yOffset = (index === 0 ? 0 : index === 1 ? 8 : 15) + shiftY;
  const scale = index === 0 ? 1 : index === 1 ? 0.96 : 0.92;
  const opacity = index === 0 ? 1 : index === 1 ? 0.95 : 0.75;
  const zIndex = 30 - index * 10;
  const resolvedAction = item.action ?? item.button;
  const actorContent = (
    <>
      <span
        className="flex shrink-0 items-center justify-center text-text-tertiary"
        style={{ color: getNotificationIconColor(item.variant, item.icon) }}
      >
        {renderNotificationIcon(item.variant, item.icon)}
      </span>
      <span
        className={`block min-w-0 ${
          item.description ? "max-w-[220px]" : "max-w-[380px]"
        } shrink-0 truncate text-text-primary text-body font-[600] leading-tight`}
      >
        {item.message}
      </span>
    </>
  );

  return (
    <motion.div
      ref={cardRef}
      layout
      initial={
        index === 0
          ? { opacity: 0, y: -20 + shiftY, scale: 0.95 }
          : { opacity: 0, y: yOffset, scale }
      }
      animate={{
        opacity,
        y: yOffset,
        scale,
        transition: {
          type: "spring",
          stiffness: 480,
          damping: 38,
          mass: 0.8,
        },
      }}
      exit={{
        opacity: 0,
        y: -48 + shiftY,
        scale: 0.92,
        transition: { duration: 0.18, ease: "easeIn" },
      }}
      drag={index === 0 ? "y" : false}
      dragConstraints={{ top: 0, bottom: 0 }}
      dragElastic={{ top: 0.85, bottom: 0.08 }}
      onDragStart={() => {
        didDragRef.current = true;
        onDeckHover?.(true);
      }}
      onDragEnd={(_, info) => {
        onDeckHover?.(false);
        setTimeout(() => {
          didDragRef.current = false;
        }, 0);
        if (
          info.offset.y < SWIPE_DISMISS_OFFSET_Y ||
          info.velocity.y < SWIPE_DISMISS_VELOCITY_Y
        ) {
          // the drag already started springing it back into place: stop that, or the card
          // drops back into view for a moment before its exit takes it away
          y.stop();
          dismiss();
        }
      }}
      onMouseEnter={() => onDeckHover?.(true)}
      onMouseLeave={() => onDeckHover?.(false)}
      data-no-window-drag
      className={`relative flex items-center gap-[8px] rounded-item bg-bg-elevated ${
        item.onClick ? "pl-[5px]" : "pl-[12px]"
      } ${resolvedAction ? "pr-[5px]" : "pr-[12px]"} py-[5px] min-h-[38px] box-border ${
        index === 0
          ? `pointer-events-auto ${
              item.onClick ? "cursor-default" : "cursor-grab"
            } active:cursor-grabbing`
          : "pointer-events-none select-none"
      }`}
      style={{
        y,
        gridArea: "1 / 1",
        zIndex,
        transformOrigin: "bottom center",
        maxWidth: "min(520px, calc(100vw - 32px))",
        minHeight: "38px",
        width:
          index > 0 && activeCardWidth ? `${activeCardWidth}px` : undefined,
        height:
          index > 0 && activeCardHeight ? `${activeCardHeight}px` : undefined,
      }}
    >
      <div className="flex min-w-0 flex-1 items-center gap-[6px]">
        {item.onClick ? (
          <button
            type="button"
            onClick={() => {
              if (didDragRef.current) return;
              item.onClick?.();
            }}
            className="flex h-[28px] min-w-0 shrink items-center gap-[8px] rounded-lg pl-[6px] pr-[10px] border-0 bg-transparent text-left cursor-pointer transition-all hover:bg-border-alpha-14 active:scale-[0.96]"
          >
            {actorContent}
          </button>
        ) : (
          <div className="flex min-w-0 shrink items-center gap-[8px]">
            {actorContent}
          </div>
        )}
        {item.description && (
          <>
            <span
              aria-hidden
              className="shrink-0 text-text-tertiary text-[12.5px] leading-tight translate-y-[1px]"
            >
              ·
            </span>
            <span className="block min-w-0 max-w-[260px] truncate text-text-tertiary text-[12.5px] leading-tight translate-y-[1px]">
              {item.description}
            </span>
          </>
        )}
      </div>
      {resolvedAction && (
        <button
          type="button"
          onClick={() => {
            resolvedAction.onClick?.();
            dismiss();
          }}
          className="inline-flex shrink-0 items-center justify-center gap-[4px] px-[10px] h-[28px] rounded-lg text-[12.5px] font-[600] bg-border-alpha-14 hover:bg-border-alpha-33 text-text-primary active:scale-[0.96] transition-all border-0 cursor-pointer"
        >
          {resolvedAction.icon && <span>{resolvedAction.icon}</span>}
          <span>{resolvedAction.label}</span>
        </button>
      )}
    </motion.div>
  );
}

function renderNotificationIcon(
  variant: ToastVariant,
  customIcon?: React.ReactNode | "checkmark" | "loader" | "info" | "error",
) {
  if (customIcon && typeof customIcon !== "string") {
    return customIcon;
  }
  const resolved = (
    typeof customIcon === "string" ? customIcon : variant
  ).toLowerCase();

  switch (resolved) {
    case "success":
    case "checkmark":
    case "check":
      return <CheckIcon />;
    case "loading":
    case "loader":
    case "spinner":
      return <SpinnerIcon />;
    case "error":
      return <ErrorIcon />;
    case "info":
    default:
      return <InfoIcon />;
  }
}

function getNotificationIconColor(
  variant: ToastVariant,
  customIcon?: React.ReactNode | "checkmark" | "loader" | "info" | "error",
): string | undefined {
  if (customIcon && typeof customIcon !== "string") {
    return undefined;
  }
  const resolved = (
    typeof customIcon === "string" ? customIcon : variant
  ).toLowerCase();

  switch (resolved) {
    case "success":
    case "checkmark":
    case "check":
      return "#34A853";
    case "error":
      return "#EA4335";
    case "loading":
    case "loader":
    case "spinner":
      return "#4285F4";
    case "info":
    default:
      return undefined;
  }
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      toast: showToast as ToastCallable,
      dismiss: dismissToast,
    };
  }
  return ctx;
}

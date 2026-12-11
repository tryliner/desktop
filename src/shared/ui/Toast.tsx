import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence } from "framer-motion";
import ScrollableText from "./ScrollableText";
import { NotificationCard } from "./ToastCard";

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

export interface Toast {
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

interface ToastSink {
  show(message: string, variant: ToastVariant, options?: ToastOptions): void;
  dismiss(id: string | number): void;
}

const toastSinks = new Set<ToastSink>();

export function showToast(
  message: string,
  variantOrOptions?: ToastVariant | ToastOptions,
  maybeOptions?: ToastOptions,
) {
  if (!message) return;
  const { variant, options } = normalizeToastArgs(
    variantOrOptions,
    maybeOptions,
  );
  for (const sink of toastSinks) sink.show(message, variant, options);
}

export function dismissToast(id: string | number) {
  for (const sink of toastSinks) sink.dismiss(id);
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

export const TOAST_PERSISTENT = 999999;

const MAX_BATCH_SIZE = 6;

function trimDeck(list: Toast[]): Toast[] {
  const next = [...list];
  for (let i = next.length - 1; i >= 0 && next.length > MAX_BATCH_SIZE; i--) {
    if (next[i]!.duration < TOAST_PERSISTENT) next.splice(i, 1);
  }
  return next;
}

export { ScrollableText };

export interface ToastBridgeProps {
  onToast: (
    message: string,
    variantOrOptions?: ToastVariant | ToastOptions,
    options?: ToastOptions,
  ) => void;
  onDismiss: (id: string | number) => void;
}

export type ToastBridge = React.ComponentType<ToastBridgeProps>;

const NO_BRIDGES: ToastBridge[] = [];

const neverInSettings = () => false;

export function ToastProvider({
  children,
  bridges = NO_BRIDGES,
  isInSettings = neverInSettings,
}: {
  children: React.ReactNode;
  bridges?: ToastBridge[];
  isInSettings?: () => boolean;
}) {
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
      const inSettings = options?.inSettings ?? isInSettings();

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
    [isInSettings],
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
    const sink: ToastSink = {
      show: (message, variant, options) => {
        toastCore(message, variant, options);
      },
      dismiss: remove,
    };
    toastSinks.add(sink);
    return () => {
      toastSinks.delete(sink);
    };
  }, [toastCore, remove]);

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
      {bridges.map((Bridge, index) => (
        <Bridge key={index} onToast={toastCore} onDismiss={remove} />
      ))}
    </ToastContext.Provider>
  );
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

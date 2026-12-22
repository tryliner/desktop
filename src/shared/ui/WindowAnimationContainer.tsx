import { useEffect, type ReactNode } from "react";
import { create } from "zustand";

export type WindowAnimationPhase =
  | "idle"
  | "minimizing"
  | "minimizing-to-tray"
  | "closing"
  | "restoring-start"
  | "restoring";

const EXIT_DURATION_MS = 170;
const RESTORE_DURATION_MS = 230;
const RECOVERY_SAFETY_MS = 1200;

interface WindowAnimationStore {
  phase: WindowAnimationPhase;
  lastExitKind: "minimize" | "tray" | "close" | null;
  triggerMinimize: () => void;
  triggerClose: () => void;
  startHideToTrayAnimation: () => void;
  notifyRestored: () => void;
  resetIdle: () => void;
}

let actionTimer: ReturnType<typeof setTimeout> | null = null;
let restoreTimer: ReturnType<typeof setTimeout> | null = null;
let safetyTimer: ReturnType<typeof setTimeout> | null = null;
let restoreFrame: number | null = null;

function clearPendingTimers(): void {
  if (actionTimer) {
    clearTimeout(actionTimer);
    actionTimer = null;
  }
  if (restoreTimer) {
    clearTimeout(restoreTimer);
    restoreTimer = null;
  }
  if (safetyTimer) {
    clearTimeout(safetyTimer);
    safetyTimer = null;
  }
  if (restoreFrame !== null && typeof cancelAnimationFrame === "function") {
    cancelAnimationFrame(restoreFrame);
    restoreFrame = null;
  }
}

function prefersReducedMotion(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const useWindowAnimationStore = create<WindowAnimationStore>(
  (set, get) => ({
    phase: "idle",
    lastExitKind: null,

    triggerMinimize: () => {
      if (get().phase !== "idle") return;

      if (process.env.NODE_ENV === "test" || prefersReducedMotion()) {
        void window.linerElectron?.minimize?.();
        return;
      }

      clearPendingTimers();

      const startExit = (toTray: boolean) => {
        if (get().phase !== "idle") return;
        set({
          phase: toTray ? "minimizing-to-tray" : "minimizing",
          lastExitKind: toTray ? "tray" : "minimize",
        });
        actionTimer = setTimeout(() => {
          actionTimer = null;
          void window.linerElectron?.minimize?.();
        }, EXIT_DURATION_MS);
        // Guard against OS/WM declining minimize so the window never stays invisible
        safetyTimer = setTimeout(() => {
          safetyTimer = null;
          if (typeof document !== "undefined" && !document.hidden) {
            get().notifyRestored();
          }
        }, RECOVERY_SAFETY_MS);
      };

      const getSettings = window.linerElectron?.getTraySettings;
      if (typeof getSettings === "function") {
        void getSettings()
          .then((settings) => startExit(Boolean(settings?.minimizeToTray)))
          .catch(() => startExit(false));
      } else {
        startExit(false);
      }
    },

    triggerClose: () => {
      if (get().phase !== "idle") return;

      if (process.env.NODE_ENV === "test" || prefersReducedMotion()) {
        void window.linerElectron?.close?.();
        return;
      }

      clearPendingTimers();

      const startClose = (toTray: boolean) => {
        if (get().phase !== "idle") return;
        set({
          phase: toTray ? "minimizing-to-tray" : "closing",
          lastExitKind: toTray ? "tray" : "close",
        });
        actionTimer = setTimeout(() => {
          actionTimer = null;
          void window.linerElectron?.close?.();
        }, EXIT_DURATION_MS);
        if (toTray) {
          safetyTimer = setTimeout(() => {
            safetyTimer = null;
            if (typeof document !== "undefined" && !document.hidden) {
              get().notifyRestored();
            }
          }, RECOVERY_SAFETY_MS);
        }
      };

      const getSettings = window.linerElectron?.getTraySettings;
      if (typeof getSettings === "function") {
        void getSettings()
          .then((settings) => startClose(Boolean(settings?.closeToTray)))
          .catch(() => startClose(false));
      } else {
        startClose(false);
      }
    },

    startHideToTrayAnimation: () => {
      if (process.env.NODE_ENV === "test" || prefersReducedMotion()) return;
      clearPendingTimers();
      set({ phase: "minimizing-to-tray", lastExitKind: "tray" });
      safetyTimer = setTimeout(() => {
        safetyTimer = null;
        if (typeof document !== "undefined" && !document.hidden) {
          get().notifyRestored();
        }
      }, RECOVERY_SAFETY_MS);
    },

    notifyRestored: () => {
      const current = get().phase;
      if (current === "idle" || current === "restoring") return;

      clearPendingTimers();

      if (process.env.NODE_ENV === "test" || prefersReducedMotion()) {
        set({ phase: "idle", lastExitKind: null });
        return;
      }

      set({ phase: "restoring-start" });
      if (typeof requestAnimationFrame === "function") {
        restoreFrame = requestAnimationFrame(() => {
          restoreFrame = requestAnimationFrame(() => {
            restoreFrame = null;
            set({ phase: "restoring" });
            restoreTimer = setTimeout(() => {
              restoreTimer = null;
              set({ phase: "idle", lastExitKind: null });
            }, RESTORE_DURATION_MS);
          });
        });
      } else {
        set({ phase: "idle", lastExitKind: null });
      }
    },

    resetIdle: () => {
      clearPendingTimers();
      set({ phase: "idle", lastExitKind: null });
    },
  }),
);

export function WindowAnimationContainer({
  children,
}: {
  children: ReactNode;
}) {
  const phase = useWindowAnimationStore((s) => s.phase);
  const lastExitKind = useWindowAnimationStore((s) => s.lastExitKind);

  useEffect(() => {
    const unsubRestored = window.linerElectron?.onWindowRestored?.(() => {
      useWindowAnimationStore.getState().notifyRestored();
    });
    const unsubBeforeHide = window.linerElectron?.onWindowBeforeHideToTray?.(
      () => {
        useWindowAnimationStore.getState().startHideToTrayAnimation();
      },
    );
    const unsubState = window.linerElectron?.onWindowStateChange?.((state) => {
      if (state.isVisible) {
        const currentPhase = useWindowAnimationStore.getState().phase;
        if (
          currentPhase === "minimizing" ||
          currentPhase === "minimizing-to-tray" ||
          currentPhase === "closing"
        ) {
          useWindowAnimationStore.getState().notifyRestored();
        }
      }
    });
    const onVisibilityChange = () => {
      if (!document.hidden) {
        useWindowAnimationStore.getState().notifyRestored();
      }
    };
    const onWindowFocus = () => {
      const currentPhase = useWindowAnimationStore.getState().phase;
      if (
        currentPhase === "minimizing" ||
        currentPhase === "minimizing-to-tray" ||
        currentPhase === "closing"
      ) {
        useWindowAnimationStore.getState().notifyRestored();
      }
    };

    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("focus", onWindowFocus);

    return () => {
      unsubRestored?.();
      unsubBeforeHide?.();
      unsubState?.();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("focus", onWindowFocus);
    };
  }, []);

  let transform = "none";
  let opacity = 1;
  let transition = "none";
  let transformOrigin = "50% 50%";

  if (phase === "minimizing") {
    transform = "translate3d(0, 22px, 0) scale(0.955)";
    opacity = 0;
    transition =
      "transform 170ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms cubic-bezier(0.22, 1, 0.36, 1)";
    transformOrigin = "50% 85%";
  } else if (phase === "minimizing-to-tray") {
    transform = "translate3d(28px, 28px, 0) scale(0.92)";
    opacity = 0;
    transition =
      "transform 170ms cubic-bezier(0.22, 1, 0.36, 1), opacity 150ms cubic-bezier(0.22, 1, 0.36, 1)";
    transformOrigin = "88% 92%";
  } else if (phase === "closing") {
    transform = "translate3d(0, 10px, 0) scale(0.94)";
    opacity = 0;
    transition =
      "transform 160ms cubic-bezier(0.22, 1, 0.36, 1), opacity 140ms cubic-bezier(0.22, 1, 0.36, 1)";
    transformOrigin = "50% 50%";
  } else if (phase === "restoring-start") {
    transform =
      lastExitKind === "tray"
        ? "translate3d(18px, 18px, 0) scale(0.95)"
        : "translate3d(0, 14px, 0) scale(0.965)";
    opacity = 0;
    transition = "none";
    transformOrigin = lastExitKind === "tray" ? "85% 90%" : "50% 80%";
  } else if (phase === "restoring") {
    transform = "translate3d(0, 0, 0) scale(1)";
    opacity = 1;
    transition =
      "transform 220ms cubic-bezier(0.22, 1, 0.36, 1), opacity 180ms cubic-bezier(0.22, 1, 0.36, 1)";
    transformOrigin = lastExitKind === "tray" ? "85% 90%" : "50% 80%";
  }

  return (
    <div
      data-window-animation-phase={phase}
      className="h-full w-full transform-gpu"
      style={{
        transform,
        opacity,
        transition,
        transformOrigin,
        willChange: phase === "idle" ? undefined : "transform, opacity",
      }}
    >
      {children}
    </div>
  );
}

export default WindowAnimationContainer;

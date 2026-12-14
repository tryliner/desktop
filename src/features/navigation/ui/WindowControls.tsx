import { motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { hasHost, windowAction } from "@/shared/host/host";
import { cn } from "@/shared/lib";
import { ISLAND_SURFACE } from "@/shared/ui";
import { useWindowState } from "../hooks/useWindowState";
import { CloseIcon, MaximizeIcon, MinimizeIcon } from "./WindowControlIcons";

export const WINDOW_CONTROLS_LAYOUT_ID = "window-controls-pill";
export const WINDOW_CONTROLS_MORPH = {
  duration: 0.28,
  ease: [0.22, 1, 0.36, 1],
} as const;

export interface WindowControlsProps {
  className?: string;
  variant?: "default" | "glass" | "island";
  style?: React.CSSProperties;
  isFullscreen?: boolean;
  embedded?: boolean;
  bare?: boolean;
}

// the window goes away right under the cursor (minimize / into the overlay), so
// chromium never sees the pointer leave and the button keeps its hover look when the
// window comes back. while this flag is on the control buttons drop their hover
// highlight; it clears on the first real mouse move after the window is back.
function suppressStaleHover() {
  const root = document.documentElement;
  root.setAttribute("data-hover-reset", "");
  (document.activeElement as HTMLElement | null)?.blur?.();
  let wentAway = false;
  const clear = () => root.removeAttribute("data-hover-reset");
  const onAway = () => {
    wentAway = true;
  };
  const onBack = () => {
    if (!wentAway) return;
    window.removeEventListener("blur", onAway);
    window.removeEventListener("focus", onBack);
    document.removeEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointermove", clear, { once: true });
  };
  const onVisibility = () => (document.hidden ? onAway() : onBack());
  window.addEventListener("blur", onAway);
  window.addEventListener("focus", onBack);
  document.addEventListener("visibilitychange", onVisibility);
}

export default function WindowControls({
  className = "",
  style,
  embedded = false,
  bare = false,
  isFullscreen = false,
}: WindowControlsProps) {
  const { t } = useTranslation();
  const { isFullScreen: isWindowFullScreen, isMaximized: isWindowMaximized } =
    useWindowState();
  const native = hasHost();
  const isMinimizeDisabled = isWindowFullScreen || !native;

  const handleMinimize = () => {
    suppressStaleHover();
    windowAction({ type: "minimize" });
  };

  const onDarkGlass = isFullscreen || !bare;

  const buttonClass = cn(
    "flex items-center justify-center rounded-control border-0 bg-transparent p-0 cursor-pointer select-none pointer-events-auto transition-[background-color,color,opacity] duration-150 active:scale-95 w-[26px] h-[26px]",
    onDarkGlass
      ? "text-white opacity-70 hover:opacity-100 hover:bg-white/12"
      : "text-text-primary opacity-70 hover:opacity-100 hover:bg-fill-hover",
  );

  const buttons = (
    <>
      <button
        type="button"
        onClick={isMinimizeDisabled ? undefined : handleMinimize}
        disabled={isMinimizeDisabled}
        aria-disabled={isMinimizeDisabled}
        data-no-tooltip="true"
        className={cn(
          buttonClass,
          isMinimizeDisabled &&
            "!opacity-25 cursor-not-allowed pointer-events-none",
        )}
        aria-label="Minimize"
      >
        <MinimizeIcon />
      </button>

      <button
        type="button"
        onClick={() => windowAction({ type: "toggleMaximize" })}
        disabled={!native}
        data-no-tooltip="true"
        className={buttonClass}
        aria-label={
          isWindowFullScreen
            ? t("common.exitFullscreen")
            : isWindowMaximized
              ? t("common.restore")
              : t("common.maximize")
        }
      >
        <MaximizeIcon isMaximized={isWindowMaximized || isWindowFullScreen} />
      </button>

      <button
        type="button"
        onClick={() => windowAction({ type: "close" })}
        disabled={!native}
        data-no-tooltip="true"
        className={cn(buttonClass, "hover:!bg-[#E81123] hover:!text-white")}
        aria-label="Close"
      >
        <CloseIcon />
      </button>
    </>
  );

  if (bare) {
    return buttons;
  }

  const capsule = (
    <motion.div
      layoutId={
        isFullscreen && embedded ? WINDOW_CONTROLS_LAYOUT_ID : undefined
      }
      transition={WINDOW_CONTROLS_MORPH}
      data-no-window-drag
      data-window-controls
      data-no-tooltip="true"
      className={cn(
        ISLAND_SURFACE,
        "flex h-[32px] items-center gap-[2px] px-[3px] select-none pointer-events-auto",
      )}
    >
      {buttons}
    </motion.div>
  );

  if (embedded) {
    return capsule;
  }

  return (
    <div
      style={style}
      className={cn(
        "absolute top-[6px] right-[6px] z-[62] flex items-center justify-end pointer-events-none select-none",
        className,
      )}
    >
      {capsule}
    </div>
  );
}

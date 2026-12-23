import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  NO_PLACEMENT,
  OutputIcon,
  OutputPicker,
  PlayerPopup,
  POPUP_WIDTH,
  type PopupPlacement,
} from "@/features/player";
import { useTranslation } from "@/languages";
import { useOutputNear, usePlaybackLink } from "@/shared/playback/link";
import { cn } from "@/shared/lib";

const SPRING = {
  type: "spring",
  stiffness: 520,
  damping: 41,
  mass: 0.8,
} as const;

const OVERHANG = 20;
const GAP = 8;

function placementOver(anchor: HTMLElement): PopupPlacement {
  const { left, right, top, bottom, width, height } =
    anchor.getBoundingClientRect();
  const popupRight = Math.round(right + OVERHANG);
  const popupBottom = Math.round(top - GAP);
  return {
    style: { right: right - popupRight, bottom: bottom - popupBottom },
    from: {
      left: left - (popupRight - POPUP_WIDTH),
      bottom: popupBottom - bottom,
      width,
      height,
    },
  };
}

export function FullscreenOutput() {
  const { t } = useTranslation();
  const near = useOutputNear();
  const remote = usePlaybackLink().role === "remote";
  const [open, setOpen] = useState(false);
  const [placement, setPlacement] = useState(NO_PLACEMENT);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
    };
    document.addEventListener("mousedown", away, true);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("mousedown", away, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className="absolute left-[calc(80%+10px)] top-1/2 -translate-y-1/2"
    >
      <AnimatePresence>
        {open && near && (
          <PlayerPopup glass placement={placement}>
            <OutputPicker glass />
          </PlayerPopup>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {near && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.6 }}
            transition={SPRING}
            aria-label={t("player.output.title")}
            title={t("player.output.title")}
            aria-expanded={open}
            onClick={() => {
              if (!open && root.current)
                setPlacement(placementOver(root.current));
              setOpen(!open);
            }}
            className={cn(
              "flex h-[36px] w-[36px] cursor-pointer items-center justify-center border-none bg-transparent transition-colors duration-200",
              remote ? "text-accent-brand" : "text-white/80 hover:text-white",
            )}
          >
            <OutputIcon size={22} />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

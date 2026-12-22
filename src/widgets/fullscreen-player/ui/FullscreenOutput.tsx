import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { OutputIcon, OutputPicker } from "@/features/player";
import { useTranslation } from "@/languages";
import { useOutputNear, usePlaybackLink } from "@/shared/playback/link";
import { cn } from "@/shared/lib";

const SPRING = {
  type: "spring",
  stiffness: 520,
  damping: 41,
  mass: 0.8,
} as const;

export function FullscreenOutput() {
  const { t } = useTranslation();
  const near = useOutputNear();
  const remote = usePlaybackLink().role === "remote";
  const [open, setOpen] = useState(false);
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
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={SPRING}
            className="absolute bottom-[44px] right-[-20px] z-10 w-[280px] origin-bottom-right rounded-[18px] bg-bg-panel p-[16px]"
          >
            <OutputPicker />
          </motion.div>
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
            onClick={() => setOpen((shown) => !shown)}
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

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/shared/lib";
import {
  SEARCH_CONTENT_HIDDEN,
  SEARCH_CONTENT_IN,
  SEARCH_CONTENT_OUT,
  SEARCH_ISLAND_SLIDE_HIDDEN,
  SEARCH_POPUP_SPRING,
  SEARCH_SLIDE_EASE,
  SEARCH_SLIDE_SHOWN,
  type SearchMotionMode,
} from "./searchMotion";

export function SearchIsland({
  motionMode,
  from,
  exitTo,
  className,
  children,
}: {
  motionMode: SearchMotionMode;
  from: Record<string, number>;
  exitTo: Record<string, number>;
  className: string;
  children: ReactNode;
}) {
  const morph = motionMode === "morph";
  const slide = motionMode === "slide";
  return (
    <motion.div
      initial={slide ? SEARCH_ISLAND_SLIDE_HIDDEN : false}
      animate={slide ? SEARCH_SLIDE_SHOWN : undefined}
      exit={slide ? SEARCH_ISLAND_SLIDE_HIDDEN : undefined}
      transition={{ duration: 0.1, ease: SEARCH_SLIDE_EASE }}
      className={cn(
        "relative w-[min(660px,calc(100vw-72px))] mt-[8px] pointer-events-auto flex flex-col",
        className,
      )}
    >
      <motion.div
        aria-hidden="true"
        initial={morph ? from : false}
        animate={{
          left: 0,
          top: 0,
          width: "100%",
          height: "100%",
          borderRadius: 8,
          opacity: 1,
        }}
        exit={
          morph
            ? {
                ...exitTo,
                transition: {
                  ...SEARCH_POPUP_SPRING,
                  opacity: { duration: 0.1, delay: 0.12 },
                },
              }
            : undefined
        }
        transition={{ ...SEARCH_POPUP_SPRING, opacity: { duration: 0.08 } }}
        className="absolute bg-bg-panel border border-border-primary/50"
      />
      <motion.div
        initial={morph ? SEARCH_CONTENT_HIDDEN : false}
        animate={SEARCH_CONTENT_IN}
        exit={morph ? SEARCH_CONTENT_OUT : undefined}
        className="relative flex-1 min-h-0 flex flex-col overflow-hidden rounded-control"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

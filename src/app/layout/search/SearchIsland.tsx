import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/shared/lib";
import {
  SEARCH_CONTENT_IN,
  SEARCH_CONTENT_OUT,
  SEARCH_POPUP_SPRING,
} from "./searchMotion";

export function SearchIsland({
  from,
  exitTo,
  className,
  children,
}: {
  from: Record<string, number>;
  exitTo: Record<string, number>;
  className: string;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  return (
    <div
      className={cn(
        "relative w-[min(660px,calc(100vw-72px))] mt-[8px] pointer-events-auto flex flex-col",
        className,
      )}
    >
      <motion.div
        aria-hidden="true"
        initial={reduceMotion ? false : from}
        animate={{
          left: 0,
          top: 0,
          width: "100%",
          height: "100%",
          borderRadius: 8,
          opacity: 1,
        }}
        exit={
          reduceMotion
            ? undefined
            : {
                ...exitTo,
                transition: {
                  ...SEARCH_POPUP_SPRING,
                  opacity: { duration: 0.1, delay: 0.12 },
                },
              }
        }
        transition={{ ...SEARCH_POPUP_SPRING, opacity: { duration: 0.08 } }}
        className="absolute bg-bg-panel border border-border-primary/50"
      />
      <motion.div
        initial={reduceMotion ? false : { opacity: 0, filter: "blur(6px)" }}
        animate={SEARCH_CONTENT_IN}
        exit={reduceMotion ? undefined : SEARCH_CONTENT_OUT}
        className="relative flex-1 min-h-0 flex flex-col overflow-hidden rounded-control"
      >
        {children}
      </motion.div>
    </div>
  );
}

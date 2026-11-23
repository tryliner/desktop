import type { ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";

const SWAP = {
  initial: { opacity: 0, scale: 0.5 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.5 },
  transition: { duration: 0.18, ease: [0.32, 0.72, 0, 1] as const },
};

/**
 * Fixed-size icon slot for button labels: swaps the icon for a spinner in the
 * same spot (cross-fade + scale) instead of adding the spinner next to it, so
 * the label never shifts.
 */
export default function IconSwap({
  loading,
  size = 16,
  children,
}: {
  loading: boolean;
  size?: number;
  children: ReactNode;
}) {
  return (
    <span
      aria-hidden
      className="relative block shrink-0"
      style={{ width: size, height: size }}
    >
      <AnimatePresence initial={false}>
        {loading ? (
          <motion.span
            key="spinner"
            {...SWAP}
            className="absolute inset-0 flex items-center justify-center"
          >
            <span className="block h-[14px] w-[14px] animate-spin rounded-full border-[2px] border-current border-t-transparent opacity-80" />
          </motion.span>
        ) : (
          <motion.span
            key="icon"
            {...SWAP}
            className="absolute inset-0 flex items-center justify-center"
          >
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

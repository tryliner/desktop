import { useState, useRef, useEffect, memo, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CursorFloat, FloatArrow } from "./CursorFloat";

export interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  /** @deprecated the tooltip follows the pointer, up and to its left; kept so callers need no change */
  side?: "right" | "left" | "top" | "bottom";
  /** @deprecated the tooltip follows the pointer; kept so callers need no change */
  align?: "center" | "start" | "end";
  /** @deprecated the tooltip follows the pointer; kept so callers need no change */
  sideOffset?: number;
  delay?: number;
  className?: string;
  disabled?: boolean;
  multiline?: boolean;
  wrapperClassName?: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * A tooltip that follows the pointer while it is over the element, up and to its left, trailing it
 * smoothly. Opened by
 * keyboard focus it stays next to the element instead. Rendered in a portal so overflow-hidden
 * ancestors (dialogs) can't clip it.
 */
function Tooltip({
  content,
  children,
  delay = 200,
  className = "",
  disabled = false,
  multiline = false,
  wrapperClassName = "",
}: TooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  // set when focus opened it: the element's centre instead of the pointer
  const [focusPoint, setFocusPoint] = useState<{ x: number; y: number } | null>(
    null,
  );
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const openLater = (byFocus: boolean) => {
    if (disabled || !content) return;
    clearTimer();
    timerRef.current = setTimeout(() => {
      const rect = anchorRef.current?.getBoundingClientRect();
      setFocusPoint(
        byFocus && rect
          ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          : null,
      );
      setIsOpen(true);
    }, delay);
  };

  const close = () => {
    clearTimer();
    setIsOpen(false);
  };

  useEffect(() => {
    if (!isOpen) return;
    // the element moves away under the pointer (scroll/resize): dismiss, it reopens on hover
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [isOpen]);

  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, []);

  useEffect(() => {
    if (!disabled) return;
    close();
  }, [disabled]);

  const show = isOpen && !disabled && content;

  return (
    <div
      ref={anchorRef}
      data-no-tooltip="true"
      className={`relative inline-flex items-center justify-center ${wrapperClassName}`}
      onMouseEnter={() => openLater(false)}
      onMouseLeave={close}
      onFocus={() => openLater(true)}
      onBlur={close}
    >
      {children}
      {mounted &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {show && (
              <CursorFloat point={focusPoint} className="z-[300]">
                <motion.div
                  role="tooltip"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.14, ease: EASE }}
                  className={`relative rounded-[4px] border border-border-primary bg-bg-elevated px-3 text-body font-medium text-text-primary select-none [[data-cover-glow=on]_&]:border-0 [[data-cover-glow=on]_&]:bg-white/60 dark:[[data-cover-glow=on]_&]:bg-black/45 [[data-cover-glow=on]_&]:backdrop-blur-[24px] [[data-cover-glow=on]_&]:backdrop-saturate-150 ${
                    multiline
                      ? "py-2 whitespace-normal min-w-[180px] max-w-[240px] leading-snug"
                      : "flex h-[30px] items-center whitespace-nowrap leading-none"
                  } ${className}`}
                  style={{
                    textRendering: "geometricPrecision",
                  }}
                >
                  {content}
                  <FloatArrow
                    fillClassName="fill-bg-elevated [[data-cover-glow=on]_&]:fill-white/60 dark:[[data-cover-glow=on]_&]:fill-black/45"
                    strokeClassName="stroke-border-primary [[data-cover-glow=on]_&]:stroke-transparent"
                  />
                </motion.div>
              </CursorFloat>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}

export default memo(Tooltip);

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/shared/lib";
import { WAVE_SLIDE } from "./motion";

type NativeProps = Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart" | "title"
>;

export interface WaveChipProps extends NativeProps {
  selected?: boolean;
  muted?: boolean;
  pillId?: string;
  meta?: string;
  children: ReactNode;
}

export const WaveChip = forwardRef<HTMLButtonElement, WaveChipProps>(
  function WaveChip(
    {
      selected = false,
      muted = false,
      pillId,
      meta,
      children,
      className,
      ...props
    },
    ref,
  ) {
    const lit = selected && !muted;
    return (
      <motion.button
        ref={ref}
        type="button"
        aria-pressed={lit}
        className={cn(
          meta && "min-w-[83px]",
          "relative inline-flex h-[32px] shrink-0 cursor-pointer items-center justify-center rounded-full border-0 px-[15px] text-body font-[500] leading-none tracking-[-0.006em] transition-colors duration-200",
          lit
            ? "z-0 bg-transparent text-chip-selected-text"
            : "z-[1] bg-wave-chip text-wave-text backdrop-blur-[14px] hover:bg-wave-chip-hover",
          className,
        )}
        {...props}
      >
        {selected ? (
          <motion.span
            aria-hidden
            layoutId={pillId}
            initial={false}
            animate={{ opacity: muted ? 0 : 1 }}
            transition={{ ...WAVE_SLIDE, opacity: { duration: 0.2 } }}
            className="absolute inset-0 bg-chip-selected"
            style={{ borderRadius: 999 }}
          />
        ) : null}
        <span className="relative flex max-w-[176px] items-baseline">
          <span className="wave-cap-box overflow-x-clip text-ellipsis whitespace-nowrap">
            {children}
          </span>
          {meta ? (
            <span
              className={cn(
                "wave-cap-box ml-[5px] text-micro font-[400] transition-colors duration-200",
                lit ? "text-chip-selected-text/60" : "text-wave-subtle",
              )}
            >
              {meta}
            </span>
          ) : null}
        </span>
      </motion.button>
    );
  },
);

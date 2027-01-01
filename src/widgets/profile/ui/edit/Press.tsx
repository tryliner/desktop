import { forwardRef } from "react";
import { motion, type HTMLMotionProps } from "framer-motion";
import { cn } from "@/shared/lib";

const SPRING = { type: "spring", stiffness: 320, damping: 20 } as const;

export type PressTone = "plain" | "strong" | "solid" | "primary";

/** filled surfaces, no glass: plain sits on a card, solid floats over images */
const TONE_CLASS: Record<PressTone, string> = {
  plain:
    "bg-fill-hover text-text-secondary hover:bg-fill-strong hover:text-text-primary",
  strong: "bg-fill-hover text-text-primary hover:bg-fill-strong",
  solid:
    "bg-bg-elevated text-text-primary shadow-[0_4px_16px_rgba(0,0,0,0.25)] hover:brightness-125",
  primary: "bg-btn-primary-bg text-btn-primary-text hover:opacity-90",
};

export interface PressProps extends HTMLMotionProps<"button"> {
  tone?: PressTone;
}

/** a filled button: hover deepens the fill, press squeezes it slightly */
export const Press = forwardRef<HTMLButtonElement, PressProps>(
  ({ tone = "plain", className, disabled, type = "button", ...rest }, ref) => (
    <motion.button
      ref={ref}
      type={type}
      disabled={disabled}
      // hover only changes the fill (classes below); the press is a light squeeze
      whileTap={disabled ? undefined : { scale: 0.97 }}
      transition={SPRING}
      className={cn(
        "flex cursor-pointer items-center justify-center gap-1.5 border-0 font-[500] transition-[background-color,color,opacity,filter] duration-150 disabled:cursor-default",
        TONE_CLASS[tone],
        className,
      )}
      {...rest}
    />
  ),
);

Press.displayName = "Press";

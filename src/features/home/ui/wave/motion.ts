import { SMOOTH_EASE } from "@/shared/hooks/useTweenedNumber";

export const WAVE_EASE = {
  duration: 0.2,
  ease: SMOOTH_EASE,
} as const;

export const WAVE_SLIDE = {
  type: "spring",
  stiffness: 500,
  damping: 38,
} as const;

export const WAVE_PRESS = { scale: 0.97 } as const;

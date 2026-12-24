export const EASE = [0.22, 1, 0.36, 1] as const;

export const ROW_TRANSITION = { duration: 0.22, ease: EASE };

export const ROW_MOTION = {
  layout: "position" as const,
  initial: { opacity: 0, y: 4, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1, height: 56 },
  exit: {
    opacity: 0,
    scale: 0.94,
    height: 0,
    marginTop: 0,
    marginBottom: 0,
    overflow: "hidden",
  },
  transition: ROW_TRANSITION,
};

export const BADGE_MOTION = {
  initial: { opacity: 0, scale: 0.9 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.9 },
  transition: ROW_TRANSITION,
};

export const FADE_MOTION = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: 0.16, ease: EASE },
};

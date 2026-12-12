export const ROOM_EASE = [0.22, 1, 0.36, 1] as const;

export const ROOM_COLLAPSE_MOTION = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { duration: 0.32, ease: ROOM_EASE },
};

export const ROOM_POP_MOTION = {
  initial: { opacity: 0, scale: 0.92 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.92 },
  transition: { duration: 0.2, ease: ROOM_EASE },
};

export const ROOM_SLIDE_IN_MOTION = {
  initial: { opacity: 0, y: -8, scale: 0.98 },
  animate: { opacity: 1, y: 0, scale: 1 },
  exit: { opacity: 0, y: -8, scale: 0.98 },
  transition: { duration: 0.26, ease: ROOM_EASE },
};

import { SHELL_EDGE_GAP, SIDEBAR_WIDTH } from "../layoutMetrics";

export const SEARCH_POPUP_LEFT = SIDEBAR_WIDTH + SHELL_EDGE_GAP;
export const SEARCH_POPUP_TOP = 6;
export const SEARCH_POPUP_SPRING = {
  type: "spring",
  stiffness: 520,
  damping: 41,
  mass: 0.8,
} as const;
export type SearchMotionMode = "morph" | "slide" | "fade";
export const SEARCH_CONTENT_HIDDEN = {
  opacity: 0,
  filter: "blur(6px)",
} as const;
export const SEARCH_CONTENT_IN = {
  opacity: 1,
  filter: "blur(0px)",
  transition: { duration: 0.16, ease: "easeOut", delay: 0.07 },
} as const;
export const SEARCH_SLIDE_EASE = [0.16, 1, 0.3, 1] as const;
export const SEARCH_SLIDE_SHOWN = { opacity: 1, y: 0, scale: 1 } as const;
export const SEARCH_BAR_SLIDE_HIDDEN = {
  opacity: 0,
  y: -12,
  scale: 0.99,
} as const;
export const SEARCH_ISLAND_SLIDE_HIDDEN = {
  opacity: 0,
  y: -6,
  scale: 0.99,
} as const;
export const SEARCH_CONTENT_OUT = {
  ...SEARCH_CONTENT_HIDDEN,
  transition: { duration: 0.08, ease: "easeIn" },
} as const;
export const SEARCH_ISLAND_FROM_BAR = {
  top: -8,
  height: 8,
  opacity: 0,
} as const;
export const SEARCH_QUERY_CACHE_TTL_MS = 60_000;

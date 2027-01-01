const SETTLE_MS = 220;
const HEIGHT_MIN_MS = 280;
const HEIGHT_MAX_MS = 460;
const HEIGHT_MS_PER_PX = 1.6;
const HEIGHT_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const HEIGHT_HANDOFF_X = 0.3;
const HEIGHT_MAX_SLOPE = 3;

export function settleDuration(duration = SETTLE_MS): number {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : duration;
}

export const GLIDE_HEIGHT_ID = "glide-height";

function heightDuration(distance: number): number {
  return Math.min(
    HEIGHT_MAX_MS,
    Math.max(HEIGHT_MIN_MS, Math.abs(distance) * HEIGHT_MS_PER_PX),
  );
}

function heightEasing(distance: number, velocity: number): string {
  const slope = distance ? (velocity * heightDuration(distance)) / distance : 0;
  if (slope <= 0) return HEIGHT_EASING;
  const handoff = Math.min(slope, HEIGHT_MAX_SLOPE) * HEIGHT_HANDOFF_X;
  return `cubic-bezier(${HEIGHT_HANDOFF_X}, ${handoff}, 0.35, 1)`;
}

export function glideHeight(
  el: HTMLElement,
  from: number,
  to: number,
  velocity = 0,
): Animation {
  return el.animate([{ height: `${from}px` }, { height: `${to}px` }], {
    id: GLIDE_HEIGHT_ID,
    duration: settleDuration(heightDuration(to - from)),
    easing: heightEasing(to - from, velocity),
  });
}

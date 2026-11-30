export const DRAG_THRESHOLD = 5;
export const HOVER_DELAY_MS = 120;
export const LIFT_SCALE = 1.02;
const SETTLE_MS = 220;
const SETTLE_EASING = "cubic-bezier(0.2, 0.8, 0.2, 1)";
const HEIGHT_MIN_MS = 280;
const HEIGHT_MAX_MS = 460;
const HEIGHT_MS_PER_PX = 1.6;
const HEIGHT_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const HEIGHT_HANDOFF_X = 0.3;
const HEIGHT_MAX_SLOPE = 3;

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export function boxOf(el: HTMLElement): Box {
  return {
    left: el.offsetLeft,
    top: el.offsetTop,
    right: el.offsetLeft + el.offsetWidth,
    bottom: el.offsetTop + el.offsetHeight,
  };
}

export function inside(box: Box, x: number, y: number): boolean {
  return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}

function settleDuration(duration = SETTLE_MS): number {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : duration;
}

export function glideFrom(el: HTMLElement, transform: string): Promise<void> {
  return el
    .animate([{ transform }, { transform: "none" }], {
      duration: settleDuration(),
      easing: SETTLE_EASING,
    })
    .finished.then(
      () => undefined,
      () => undefined,
    );
}

export function glideMoved(
  cards: Map<string, HTMLElement>,
  previous: Map<string, Box>,
  skip: string | undefined,
): void {
  for (const [key, el] of cards) {
    const from = previous.get(key);
    if (key === skip || !from) continue;
    const to = boxOf(el);
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    if (dx || dy) void glideFrom(el, `translate(${dx}px, ${dy}px)`);
  }
}

const ALIGN_MS = 460;
const ALIGN_STAGGER_MS = 50;
const ALIGN_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

export function glideAligned(
  cards: Map<string, HTMLElement>,
  previous: Map<string, Box>,
): void {
  const moved: { el: HTMLElement; dx: number; dy: number; top: number }[] = [];
  for (const [key, el] of cards) {
    const from = previous.get(key);
    if (!from) continue;
    const to = boxOf(el);
    const dx = from.left - to.left;
    const dy = from.top - to.top;
    if (dx || dy) moved.push({ el, dx, dy, top: to.top });
  }
  moved
    .sort((a, b) => a.top - b.top)
    .forEach(({ el, dx, dy }, index) => {
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }],
        {
          duration: settleDuration(ALIGN_MS),
          delay: settleDuration(index * ALIGN_STAGGER_MS),
          easing: ALIGN_EASING,
          fill: "backwards",
        },
      );
    });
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

export function swallowNextClick(): void {
  const swallow = (event: MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener("click", swallow, { capture: true, once: true });
  setTimeout(() => window.removeEventListener("click", swallow, true), 0);
}

export function liftTo(el: HTMLElement, left: number, top: number): void {
  const dx = left - el.offsetLeft;
  const dy = top - el.offsetTop;
  el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(${LIFT_SCALE})`;
}

export function landFrom(
  el: HTMLElement,
  left: number,
  top: number,
): Promise<void> {
  el.style.transform = "";
  const dx = left - el.offsetLeft;
  const dy = top - el.offsetTop;
  return glideFrom(el, `translate(${dx}px, ${dy}px) scale(${LIFT_SCALE})`);
}

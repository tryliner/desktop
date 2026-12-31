import { flushSync } from "react-dom";

const REVEAL_DURATION_MS = 520;
const REVEAL_EASING = "cubic-bezier(0.33, 0.33, 0.67, 1)";

export interface RevealOrigin {
  x: number;
  y: number;
}

function prefersReducedMotion(): boolean {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
}

// percentages, not px: on a scaled display (e.g. 133%) px lengths on the view
// transition pseudo-element come out short, so the circle never reaches the corners
function revealClipPath({ x, y }: RevealOrigin): [string, string] {
  const { innerWidth: width, innerHeight: height } = window;
  const radius = Math.hypot(Math.max(x, width - x), Math.max(y, height - y));
  // a circle() radius percentage is relative to the box diagonal over root two
  const end = (radius / (Math.hypot(width, height) / Math.SQRT2)) * 100;
  const at = `at ${(x / width) * 100}% ${(y / height) * 100}%`;
  return [`circle(0% ${at})`, `circle(${end}% ${at})`];
}

export function revealThemeChange(
  apply: () => void,
  origin: RevealOrigin,
): void {
  if (
    typeof document.startViewTransition !== "function" ||
    prefersReducedMotion()
  ) {
    apply();
    return;
  }
  const transition = document.startViewTransition(() => {
    flushSync(apply);
  });
  void transition.ready
    .then(() => {
      document.documentElement.animate(
        {
          clipPath: revealClipPath(origin),
        },
        {
          duration: REVEAL_DURATION_MS,
          easing: REVEAL_EASING,
          pseudoElement: "::view-transition-new(root)",
        },
      );
    })
    .catch(() => undefined);
}

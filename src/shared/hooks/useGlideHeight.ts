import { useLayoutEffect, useRef } from "react";
import { GLIDE_HEIGHT_ID, glideHeight } from "@/shared/lib/glideHeight";

const VELOCITY_PROBE_MS = 16;

interface Glide {
  from: number;
  to: number;
  velocity: number;
}

function heightVelocity(el: HTMLElement, animation: Animation, shown: number) {
  const elapsed = animation.currentTime;
  if (typeof elapsed !== "number" || elapsed < VELOCITY_PROBE_MS) return 0;
  animation.currentTime = elapsed - VELOCITY_PROBE_MS;
  const earlier = el.getBoundingClientRect().height;
  animation.currentTime = elapsed;
  return (shown - earlier) / VELOCITY_PROBE_MS;
}

function continueFrom(animation: Animation, elapsed: number) {
  const now = document.timeline.currentTime;
  if (typeof now === "number") animation.startTime = now - elapsed;
}

export function useGlideHeight<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const settled = useRef<number | null>(null);
  const glide = useRef<Glide | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const running = el
      .getAnimations()
      .find((animation) => animation.id === GLIDE_HEIGHT_ID);
    const shown = el.getBoundingClientRect().height;
    const elapsed = running?.currentTime;
    const velocity = running ? heightVelocity(el, running, shown) : 0;
    running?.cancel();
    const natural = el.offsetHeight;
    const active = running ? glide.current : null;
    if (active && Math.abs(active.to - natural) <= 0.5) {
      continueFrom(
        glideHeight(el, active.from, active.to, active.velocity),
        typeof elapsed === "number" ? elapsed : 0,
      );
      return;
    }
    const from = running ? shown : settled.current;
    settled.current = natural;
    if (from === null || Math.abs(from - natural) <= 0.5) return;
    glide.current = { from, to: natural, velocity };
    const next = glideHeight(el, from, natural, velocity);
    if (running) continueFrom(next, 0);
  });

  return ref;
}

import { useCallback, useEffect, useRef, useState } from "react";

const FADE = 7;

function maskOf(el: HTMLElement): string | undefined {
  const { scrollTop, clientHeight, scrollHeight } = el;
  if (scrollHeight <= clientHeight + 1) return undefined;
  const top = scrollTop > 2 ? "transparent 0%" : "black 0%";
  const bottom =
    scrollTop + clientHeight < scrollHeight - 2
      ? "transparent 100%"
      : "black 100%";
  return `linear-gradient(to bottom, ${top}, black ${FADE}%, black ${100 - FADE}%, ${bottom})`;
}

export function useEdgeFade() {
  const ref = useRef<HTMLDivElement>(null);
  const [mask, setMask] = useState<string | undefined>();

  const update = useCallback(() => {
    if (ref.current) setMask(maskOf(ref.current));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (el.firstElementChild) observer.observe(el.firstElementChild);
    return () => observer.disconnect();
  }, [update]);

  const style = mask ? { maskImage: mask, WebkitMaskImage: mask } : undefined;
  return { ref, style, onScroll: update };
}

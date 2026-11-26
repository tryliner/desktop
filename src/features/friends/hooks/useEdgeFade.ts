import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";

const FADE_PX = 28;
const MASK =
  "linear-gradient(to bottom, transparent 0px, black var(--fade-t), black calc(100% - var(--fade-b)), transparent 100%)";

function edgesOf(el: HTMLElement): { top: boolean; bottom: boolean } {
  const { scrollTop, clientHeight, scrollHeight } = el;
  if (scrollHeight <= clientHeight + 1) return { top: false, bottom: false };
  return {
    top: scrollTop > 2,
    bottom: scrollTop + clientHeight < scrollHeight - 2,
  };
}

export function useEdgeFade() {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ top: false, bottom: false });

  const update = useCallback(() => {
    if (!ref.current) return;
    const next = edgesOf(ref.current);
    setEdges((prev) =>
      prev.top === next.top && prev.bottom === next.bottom ? prev : next,
    );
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

  const style = useMemo(
    () =>
      ({
        maskImage: MASK,
        WebkitMaskImage: MASK,
        "--fade-t": edges.top ? `${FADE_PX}px` : "0px",
        "--fade-b": edges.bottom ? `${FADE_PX}px` : "0px",
        transition: "--fade-t 220ms ease, --fade-b 220ms ease",
      }) as CSSProperties,
    [edges.top, edges.bottom],
  );

  return { ref, style, onScroll: update };
}

import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";

export interface PageCoverBackdropProps {
  coverSrc: string | null;
  coverCrossOrigin?: "anonymous";
  isDark?: boolean;
  /** blur radius in px */
  blur?: number;
  /** extra darkening on top of the cover, 0..1 */
  dim?: number;
}

const FILL_DARKEN = 0.38;
const FADE_MS = 380;
const HIDDEN_LAYER_ID = -1;

const COVER_FADE =
  "linear-gradient(to bottom, rgba(0, 0, 0, 1) 0%, rgba(0, 0, 0, 0.9) 45%, rgba(0, 0, 0, 0) 100%)";

function sampleLuma(img: HTMLImageElement): number | null {
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx || !img.naturalWidth || !img.naturalHeight) return null;
  try {
    ctx.drawImage(img, 0, 0, 16, 16);
    const data = ctx.getImageData(0, 0, 16, 16).data;
    let total = 0;
    for (let i = 0; i < data.length; i += 4) {
      total +=
        (0.2126 * data[i]! + 0.7152 * data[i + 1]! + 0.0722 * data[i + 2]!) /
        255;
    }
    return total / (data.length / 4);
  } catch {
    return null;
  }
}

/**
 * Crisp 1:1 Slice shift on a 512x512 square canvas (no aspect stretching):
 * varied vertical strips with seamless vertical wrapping and soft edge overlap.
 */
function buildSliceShiftUrl(img: HTMLImageElement): string | null {
  if (!img.naturalWidth || !img.naturalHeight) return null;
  const S = 512;
  try {
    const srcCanvas = document.createElement("canvas");
    srcCanvas.width = S;
    srcCanvas.height = S;
    const sctx = srcCanvas.getContext("2d");
    if (!sctx) return null;
    const scale = Math.max(S / img.naturalWidth, S / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    sctx.drawImage(img, (S - dw) / 2, (S - dh) / 2, dw, dh);

    const raw = document.createElement("canvas");
    raw.width = S;
    raw.height = S;
    const rctx = raw.getContext("2d");
    if (!rctx) return null;

    let x = 0;
    let i = 0;
    while (x < S) {
      const h1 = Math.sin(i * 127.1 + 311.7) * 43758.5453;
      const r1 = h1 - Math.floor(h1);
      const h2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
      const r2 = h2 - Math.floor(h2);

      const w = Math.max(12, Math.round(14 + r1 * 28));
      const sw = Math.min(w + 6, S - x);
      const shiftY = Math.round(r2 * S);

      rctx.globalAlpha = i === 0 ? 1 : 0.82;
      rctx.drawImage(srcCanvas, x, 0, sw, S, x, -shiftY, sw, S);
      rctx.drawImage(srcCanvas, x, 0, sw, S, x, S - shiftY, sw, S);
      x += w;
      i++;
    }

    // Smear the slice seams softly so they blend like a shader instead of hard cuts
    const out = document.createElement("canvas");
    out.width = S;
    out.height = S;
    const ctx = out.getContext("2d");
    if (!ctx) return null;
    ctx.filter = "blur(10px)";
    ctx.drawImage(raw, -12, -12, S + 24, S + 24);
    ctx.globalAlpha = 0.5;
    ctx.filter = "blur(22px)";
    ctx.drawImage(raw, -24, 0, S + 48, S);

    return out.toDataURL("image/jpeg", 0.9);
  } catch {
    return null;
  }
}

interface Layer {
  id: number;
  src: string;
}

let nextLayerId = 1;

/**
 * Blurred cover behind a page. Cover changes crossfade: the previous image
 * stays underneath until the new one has loaded and faded in on top.
 */
function PageCoverBackdropComponent({
  coverSrc,
  coverCrossOrigin = "anonymous",
  isDark = true,
  blur = 56,
  dim = 0.22,
}: PageCoverBackdropProps) {
  const [layers, setLayers] = useState<Layer[]>(() =>
    coverSrc ? [{ id: nextLayerId++, src: coverSrc }] : [],
  );
  const [loadedIds, setLoadedIds] = useState<Set<number>>(() => new Set());
  // id of the layer that is currently shown; everything else fades out
  const [visibleId, setVisibleId] = useState<number | null>(null);
  const [luma, setLuma] = useState<number | null>(null);
  const [shiftedBySrc, setShiftedBySrc] = useState<ReadonlyMap<string, string>>(
    () => new Map(),
  );
  const [opaqueSrcs, setOpaqueSrcs] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const cleanupTimerRef = useRef<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const location = useLocation();
  const coverSrcRef = useRef(coverSrc);
  coverSrcRef.current = coverSrc;
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const loadedIdsRef = useRef(loadedIds);
  loadedIdsRef.current = loadedIds;
  const opacity = isDark ? 0.6 : 0.45;

  // a new cover pushes a layer on top; at most two layers live at once
  useEffect(() => {
    if (!coverSrc) {
      setVisibleId(HIDDEN_LAYER_ID);
      if (cleanupTimerRef.current) window.clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = window.setTimeout(() => {
        cleanupTimerRef.current = null;
        setLayers([]);
        setLoadedIds(new Set());
      }, FADE_MS + 60);
      return;
    }
    const current = layersRef.current;
    const top = current[current.length - 1];
    if (top && top.src === coverSrc) {
      if (loadedIdsRef.current.has(top.id)) {
        if (cleanupTimerRef.current)
          window.clearTimeout(cleanupTimerRef.current);
        cleanupTimerRef.current = null;
        setVisibleId(top.id);
      }
      return;
    }
    setLayers((prev) => [
      ...prev.slice(-1),
      { id: nextLayerId++, src: coverSrc },
    ]);
  }, [coverSrc]);

  useEffect(() => {
    return () => {
      if (cleanupTimerRef.current) window.clearTimeout(cleanupTimerRef.current);
    };
  }, []);

  // When scrolling down the page, keep the backdrop at the top of the content
  // instead of letting it follow the viewport scroll down.
  useEffect(() => {
    const content = contentRef.current;
    const container = containerRef.current;
    if (!content || !container) return;

    const main = container.parentElement;
    if (!main) return;

    let frame = 0;

    const findActiveScroller = (): HTMLElement | null => {
      const scrollers = main.querySelectorAll<HTMLElement>(".overflow-y-auto");
      for (const scroller of scrollers) {
        if (scroller.closest("aside") || scroller.closest("[role='dialog']"))
          continue;
        if (scroller.scrollTop > 0) return scroller;
      }
      for (const scroller of scrollers) {
        if (scroller.closest("aside") || scroller.closest("[role='dialog']"))
          continue;
        if (scroller.scrollHeight > scroller.clientHeight) return scroller;
      }
      return null;
    };

    const updateTransform = (target?: HTMLElement | null) => {
      frame = 0;
      if (!contentRef.current) return;
      let scrollTop = 0;
      if (target && target instanceof HTMLElement) {
        scrollTop = Math.max(0, target.scrollTop);
      } else {
        const scroller = findActiveScroller();
        if (scroller) {
          scrollTop = Math.max(0, scroller.scrollTop);
        }
      }
      contentRef.current.style.transform =
        scrollTop > 0 ? `translate3d(0, -${scrollTop}px, 0)` : "";
    };

    const onScroll = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      if (!main.contains(target)) return;
      if (target.closest("aside") || target.closest("[role='dialog']")) return;
      if (target.scrollHeight <= target.clientHeight) return;

      if (!frame) {
        frame = requestAnimationFrame(() => updateTransform(target));
      }
    };

    main.addEventListener("scroll", onScroll, { capture: true, passive: true });
    updateTransform();

    return () => {
      main.removeEventListener("scroll", onScroll, { capture: true });
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  useLayoutEffect(() => {
    const main = containerRef.current?.parentElement;
    if (!main) return;
    const frame = requestAnimationFrame(() => {
      const scrollers = main.querySelectorAll<HTMLElement>(".overflow-y-auto");
      let active: HTMLElement | null = null;
      for (const scroller of scrollers) {
        if (scroller.closest("aside") || scroller.closest("[role='dialog']"))
          continue;
        if (scroller.scrollTop > 0) {
          active = scroller;
          break;
        }
      }
      const scrollTop = Math.max(0, active?.scrollTop ?? 0);
      if (contentRef.current) {
        contentRef.current.style.transform =
          scrollTop > 0 ? `translate3d(0, -${scrollTop}px, 0)` : "";
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [location.pathname, location.search]);

  const handleLoad = (layer: Layer, img: HTMLImageElement) => {
    setLoadedIds((prev) => {
      if (prev.has(layer.id)) return prev;
      const next = new Set(prev);
      next.add(layer.id);
      return next;
    });
    const isTop = layers[layers.length - 1]?.id === layer.id;
    if (!isTop || coverSrcRef.current !== layer.src) return;
    setLuma(sampleLuma(img));
    const shifted = buildSliceShiftUrl(img);
    if (shifted) {
      setShiftedBySrc((prev) => {
        if (prev.get(layer.src) === shifted) return prev;
        const next = new Map(prev);
        next.set(layer.src, shifted);
        return next;
      });
    }
    // the new layer fades in while the previous one fades out at the same time,
    // so the combined density stays level; the old layer is dropped only after
    // its opacity transition has finished and it is already invisible
    setVisibleId(layer.id);
    if (cleanupTimerRef.current) window.clearTimeout(cleanupTimerRef.current);
    cleanupTimerRef.current = window.setTimeout(() => {
      cleanupTimerRef.current = null;
      setLayers((prev) => prev.filter((l) => l.id === layer.id));
      setLoadedIds((prev) => {
        const next = new Set<number>();
        if (prev.has(layer.id)) next.add(layer.id);
        return next;
      });
    }, FADE_MS + 60);
  };

  const isDarkCover = luma !== null && luma < 0.28;
  const brightness =
    luma === null
      ? 1
      : luma < 0.28
        ? Math.min(2.6, 1 + (0.28 - luma) * 5.5)
        : 1;
  const saturation = isDarkCover ? 175 : 135;
  const effectiveDim = isDarkCover ? 0.06 : dim;
  // Figma node 1072:1503 uses 0.30 opacity on bright covers; boost slightly for dark covers
  const layerOpacity = isDarkCover ? 0.55 : 0.38;

  return (
    <div
      ref={containerRef}
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden rounded-[14px] select-none"
      aria-hidden="true"
    >
      <div
        ref={contentRef}
        className="absolute inset-x-0 top-0 h-[50%] overflow-hidden will-change-transform"
        style={{ maskImage: COVER_FADE, WebkitMaskImage: COVER_FADE }}
      >
        {/* Base layer: softly smeared slice-shifted texture */}
        {layers.map((layer) => {
          const displaySrc = shiftedBySrc.get(layer.src) ?? layer.src;
          return (
            <img
              key={`slice-${layer.id}`}
              src={displaySrc}
              alt=""
              crossOrigin={
                displaySrc === layer.src &&
                coverCrossOrigin &&
                !opaqueSrcs.has(layer.src)
                  ? coverCrossOrigin
                  : undefined
              }
              draggable={false}
              decoding="async"
              onLoad={(e) => {
                if (displaySrc === layer.src)
                  handleLoad(layer, e.currentTarget);
              }}
              onError={() =>
                setOpaqueSrcs((prev) =>
                  prev.has(layer.src) ? prev : new Set(prev).add(layer.src),
                )
              }
              className="absolute inset-0 h-full w-full object-cover select-none ease-out"
              style={{
                filter: `blur(16px) brightness(${brightness.toFixed(2)}) saturate(${saturation + 10}%)`,
                transform: "scale(1.08)",
                opacity:
                  loadedIds.has(layer.id) &&
                  (visibleId === null || visibleId === layer.id)
                    ? layerOpacity * 0.9
                    : 0,
                transition: `opacity ${FADE_MS}ms ease-out`,
              }}
            />
          );
        })}
        {/* Top layer: heavy progressive blur ON TOP of the slice shift */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{
            maskImage:
              "linear-gradient(to bottom, rgba(0, 0, 0, 0.35) 0%, rgba(0, 0, 0, 0.82) 32%, rgba(0, 0, 0, 1) 65%)",
            WebkitMaskImage:
              "linear-gradient(to bottom, rgba(0, 0, 0, 0.35) 0%, rgba(0, 0, 0, 0.82) 32%, rgba(0, 0, 0, 1) 65%)",
          }}
        >
          {layers.map((layer) => {
            const displaySrc = shiftedBySrc.get(layer.src) ?? layer.src;
            return (
              <img
                key={`blur-top-${layer.id}`}
                src={displaySrc}
                alt=""
                crossOrigin={
                  displaySrc === layer.src &&
                  coverCrossOrigin &&
                  !opaqueSrcs.has(layer.src)
                    ? coverCrossOrigin
                    : undefined
                }
                draggable={false}
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover select-none ease-out"
                style={{
                  filter: `blur(${Math.max(60, blur + 8)}px) brightness(${brightness.toFixed(2)}) saturate(${saturation}%)`,
                  transform: "scale(1.16)",
                  opacity:
                    loadedIds.has(layer.id) &&
                    (visibleId === null || visibleId === layer.id)
                      ? layerOpacity
                      : 0,
                  transition: `opacity ${FADE_MS}ms ease-out`,
                }}
              />
            );
          })}
        </div>
        {isDark && effectiveDim > 0 && (
          <div
            className="absolute inset-0 transition-colors duration-300"
            style={{ backgroundColor: `rgba(0, 0, 0, ${effectiveDim})` }}
          />
        )}
      </div>
      {!isDark && visibleId !== HIDDEN_LAYER_ID && (
        <div className="absolute inset-0 bg-bg-surface/75" />
      )}
    </div>
  );
}

export const PageCoverBackdrop = memo(PageCoverBackdropComponent);
export default PageCoverBackdrop;

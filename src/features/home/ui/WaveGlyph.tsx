import { memo, useEffect, useRef } from "react";
import {
  isWindowVisible,
  onWindowVisibilityChange,
} from "@/shared/utils/windowVisibility";

// a soft ambient loop does not need the display's refresh rate (144 Hz+ is
// common); 30 fps while it reacts to playback/hover, 15 fps while it idles
const ACTIVE_FRAME_MS = 1000 / 30;
const IDLE_FRAME_MS = 1000 / 15;
const FRAME_SLACK_MS = 2;
// dots are batched into this many alpha levels: a handful of fill() calls per
// frame instead of one beginPath/arc/fill (and alpha change) per dot
const ALPHA_LEVELS = 8;

const BAYER_4X4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

export interface WaveGlyphProps {
  playing?: boolean;
  className?: string;
}

function readThemePalette() {
  const root = document.documentElement;
  const isLight =
    root.dataset.theme === "light" ||
    (!root.classList.contains("dark") && root.dataset.theme !== "dark");
  const accentColor =
    getComputedStyle(root).getPropertyValue("--accent-brand-text").trim() ||
    (isLight ? "#86b864" : "#dcf4ca");
  return { isLight, accentColor };
}

/**
 * Animated dithered dot-matrix wave glyph.
 * Volumetric harmonic orb with subtle leftward elongation, internal ripples, and 4x4 Bayer dithering.
 */
function WaveGlyph({ playing = false, className = "" }: WaveGlyphProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playingRef = useRef(playing);
  const hoveredRef = useRef(false);

  playingRef.current = playing;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let { isLight, accentColor } = readThemePalette();

    const reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    const cell = 5;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let drawW = 0;
    let drawH = 0;
    let cols = 0;
    let rows = 0;
    let offsetX = 0;
    let offsetY = 0;

    const syncMetrics = () => {
      const w = Math.max(1, Math.round(canvas.clientWidth));
      const h = Math.max(1, Math.round(canvas.clientHeight));
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w === drawW && h === drawH && nextDpr === dpr) return;
      drawW = w;
      drawH = h;
      dpr = nextDpr;
      canvas.width = Math.round(drawW * dpr);
      canvas.height = Math.round(drawH * dpr);
      cols = Math.floor(drawW / cell);
      rows = Math.floor(drawH / cell);
      offsetX = (drawW - cols * cell) / 2 + cell / 2;
      offsetY = (drawH - rows * cell) / 2 + cell / 2;
    };

    syncMetrics();

    let rafId = 0;
    let lastTs = performance.now();
    let phase = 0;
    let energy = playingRef.current ? 1 : 0;
    let hover = 0;
    let inView = true;
    let focused = document.hasFocus();

    // the main window runs with backgroundThrottling off, so chromium keeps
    // producing frames for it when it is merely covered (a fullscreen game);
    // stop on minimize/hide, when scrolled away, and when the app is not in
    // front. it is decoration, a frozen frame is fine there
    const shouldAnimate = () =>
      !reducedMotion && inView && focused && isWindowVisible();

    const frameMs = () =>
      playingRef.current || hoveredRef.current || energy > 0.05
        ? ACTIVE_FRAME_MS
        : IDLE_FRAME_MS;

    const loop = (now: number) => {
      rafId = 0;
      if (!shouldAnimate()) return;
      rafId = requestAnimationFrame(loop);
      if (now - lastTs < frameMs() - FRAME_SLACK_MS) return;
      render(now);
    };

    const render = (now: number) => {
      syncMetrics();
      if (drawW <= 1 || drawH <= 1) return;

      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const targetEnergy = playingRef.current ? 1 : 0;
      const targetHover = hoveredRef.current ? 1 : 0;
      energy += (targetEnergy - energy) * Math.min(1, dt * 5);
      hover += (targetHover - hover) * Math.min(1, dt * 8);

      const speed = 0.75 + energy * 1.15 + hover * 0.35;
      if (!reducedMotion) {
        phase += dt * speed;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, drawW, drawH);
      ctx.fillStyle = accentColor;
      const levels = Array.from({ length: ALPHA_LEVELS }, () => new Path2D());

      const cx = drawW * 0.52;
      const cy = drawH * 0.5;
      const rx = drawW * 0.44;
      const ry = drawH * 0.43;
      const rippleScale = Math.min(rx, ry);
      const radiusScale = 1 + hover * 0.05 + energy * 0.03;
      // Gentle low-frequency modulation so the silhouette stays smooth and sculptural
      const wobble = 0.075 + energy * 0.045 + hover * 0.02;

      for (let gy = 0; gy < rows; gy++) {
        const py = offsetY + gy * cell;
        const dy = py - cy;
        const ny = dy / (ry * radiusScale);
        const bayerRow = BAYER_4X4[gy & 3]!;

        for (let gx = 0; gx < cols; gx++) {
          const px = offsetX + gx * cell;
          const dx = px - cx;
          const nx = dx / (rx * radiusScale);

          const dist = Math.hypot(nx, ny);
          if (dist > 1.12) continue;

          const angle = Math.atan2(ny, nx);
          const contour =
            1 +
            wobble * Math.sin(2 * angle + phase * 0.9) +
            wobble * 0.6 * Math.cos(3 * angle - phase * 1.15);

          const normR = dist / contour;
          if (normR > 1.05) continue;

          // Keep internal ripple frequency isotropic in pixel space so rings don't look stretched
          const isoR = Math.hypot(dx, dy) / rippleScale;
          const ripple =
            0.5 +
            0.5 *
              Math.sin(
                isoR * 6.2 -
                  phase * 2.1 +
                  Math.sin(angle * 2 - phase * 0.8) * 0.9,
              );

          const edge = Math.max(0, 1 - Math.pow(normR, 2.2));
          const ring = Math.exp(-Math.pow((normR - 0.66) / 0.22, 2));
          const intensity = Math.min(
            1,
            edge * (0.48 + 0.52 * ripple) + ring * (0.28 + 0.18 * energy),
          );

          const threshold = (bayerRow[gx & 3]! + 0.5) / 16;
          if (intensity <= threshold * 0.82) continue;

          const dotR = 0.75 + intensity * 1.25;
          const level =
            levels[
              Math.min(ALPHA_LEVELS - 1, Math.floor(intensity * ALPHA_LEVELS))
            ]!;
          level.moveTo(px + dotR, py);
          level.arc(px, py, dotR, 0, Math.PI * 2);
        }
      }
      for (let i = 0; i < ALPHA_LEVELS; i++) {
        const intensity = (i + 0.5) / ALPHA_LEVELS;
        ctx.globalAlpha = isLight
          ? 0.48 + intensity * 0.52
          : 0.32 + intensity * 0.68;
        ctx.fill(levels[i]!);
      }
      ctx.globalAlpha = 1;
    };

    const start = () => {
      if (rafId || !shouldAnimate()) return;
      lastTs = performance.now();
      rafId = requestAnimationFrame(loop);
    };

    const stop = () => {
      cancelAnimationFrame(rafId);
      rafId = 0;
    };

    const sync = () => (shouldAnimate() ? start() : stop());

    const stopWatchingVisibility = onWindowVisibilityChange(sync);

    const observer = new ResizeObserver(() => {
      syncMetrics();
      if (reducedMotion) render(performance.now());
      else start();
    });
    observer.observe(canvas);

    // scrolled out of view (the home feed scrolls past the hero): stop drawing
    const viewObserver = new IntersectionObserver(([entry]) => {
      inView = entry?.isIntersecting ?? true;
      sync();
    });
    viewObserver.observe(canvas);

    const onFocus = () => {
      focused = true;
      sync();
    };
    const onBlur = () => {
      focused = false;
      sync();
    };
    window.addEventListener("focus", onFocus);
    window.addEventListener("blur", onBlur);

    const themeObserver = new MutationObserver(() => {
      ({ isLight, accentColor } = readThemePalette());
      if (reducedMotion) render(performance.now());
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });

    if (reducedMotion) {
      render(performance.now());
    } else {
      start();
    }

    return () => {
      observer.disconnect();
      viewObserver.disconnect();
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("blur", onBlur);
      themeObserver.disconnect();
      stopWatchingVisibility();
      stop();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      onPointerEnter={() => {
        hoveredRef.current = true;
      }}
      onPointerLeave={() => {
        hoveredRef.current = false;
      }}
      className={`block h-full w-full select-none ${className}`.trim()}
    />
  );
}

export default memo(WaveGlyph);

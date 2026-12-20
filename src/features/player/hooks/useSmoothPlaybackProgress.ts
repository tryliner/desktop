import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { playerEngine } from "../engine/playerEngine";
import {
  isWindowVisible,
  onWindowVisibilityChange,
} from "@/shared/utils/windowVisibility";

export interface SmoothPlaybackProgressOptions {
  elementRef: RefObject<HTMLElement | null>;
  positionMs: number;
  durationMs: number;
  isPlaying: boolean;
  playbackRate?: number;
  scrubProgress?: number | null;
  trackId?: string | null;
  mode: "scaleX" | "translateX";
}

const JUMP_THRESHOLD_MS = 900;
const JUMP_TRANSITION = "transform 220ms cubic-bezier(0.22, 1, 0.36, 1)";

function clampRatio(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function formatTransform(ratio: number, mode: "scaleX" | "translateX"): string {
  const clamped = clampRatio(ratio);
  return mode === "scaleX"
    ? `scaleX(${clamped})`
    : `translateX(${(clamped - 1) * 100}%)`;
}

/**
 * Drives a progress bar DOM element directly at display refresh rate while playing,
 * reading the live HTMLAudioElement clock (with monotonic wall-clock fallback) so
 * playback progress glides smoothly with zero 1-second jumps and zero React re-renders.
 */
export function useSmoothPlaybackProgress({
  elementRef,
  positionMs,
  durationMs,
  isPlaying,
  playbackRate = 1,
  scrubProgress = null,
  trackId,
  mode,
}: SmoothPlaybackProgressOptions): void {
  const anchorRef = useRef({
    positionMs: Math.max(0, positionMs),
    timestamp: typeof performance !== "undefined" ? performance.now() : 0,
    trackId: trackId ?? null,
    lastAppliedMs: Math.max(0, positionMs),
    initialized: false,
  });
  const jumpTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (jumpTimerRef.current) {
        clearTimeout(jumpTimerRef.current);
        jumpTimerRef.current = null;
      }
    };
  }, []);

  // Synchronously paint initial / scrub / seek / paused positions without flicker
  useLayoutEffect(() => {
    const el = elementRef.current;
    const now = typeof performance !== "undefined" ? performance.now() : 0;
    const clampedPos =
      durationMs > 0
        ? Math.min(durationMs, Math.max(0, positionMs))
        : Math.max(0, positionMs);
    const prev = anchorRef.current;
    const trackChanged = prev.initialized && (trackId ?? null) !== prev.trackId;
    const jumped =
      prev.initialized &&
      (trackChanged ||
        Math.abs(clampedPos - prev.lastAppliedMs) > JUMP_THRESHOLD_MS);

    anchorRef.current = {
      positionMs: clampedPos,
      timestamp: now,
      trackId: trackId ?? null,
      // While continuously playing without a jump, keep lastAppliedMs monotonic
      // so a slightly delayed timeupdate never pulls the fill backwards.
      lastAppliedMs:
        !prev.initialized || jumped || !isPlaying
          ? clampedPos
          : Math.max(prev.lastAppliedMs, clampedPos),
      initialized: true,
    };

    if (!el) return;

    if (scrubProgress !== null) {
      if (jumpTimerRef.current) {
        clearTimeout(jumpTimerRef.current);
        jumpTimerRef.current = null;
      }
      el.style.transition = "none";
      el.style.transform = formatTransform(scrubProgress, mode);
      return;
    }

    const ratio = durationMs > 0 ? clampRatio(clampedPos / durationMs) : 0;

    if (!prev.initialized) {
      el.style.transition = "none";
      el.style.transform = formatTransform(ratio, mode);
    } else if (jumped) {
      el.style.transition = JUMP_TRANSITION;
      el.style.transform = formatTransform(ratio, mode);
      if (jumpTimerRef.current) clearTimeout(jumpTimerRef.current);
      jumpTimerRef.current = setTimeout(() => {
        jumpTimerRef.current = null;
        if (elementRef.current) {
          elementRef.current.style.transition = "none";
        }
      }, 230);
    } else if (!isPlaying) {
      el.style.transition = "none";
      el.style.transform = formatTransform(ratio, mode);
    }
  }, [
    elementRef,
    positionMs,
    durationMs,
    isPlaying,
    scrubProgress,
    trackId,
    mode,
  ]);

  // Continuous display-refresh interpolation loop while playing & window visible
  useEffect(() => {
    if (
      !isPlaying ||
      durationMs <= 0 ||
      scrubProgress !== null ||
      typeof requestAnimationFrame === "undefined"
    ) {
      return;
    }

    let rafId: number | null = null;
    let visible = isWindowVisible();
    const rate = playbackRate > 0 ? playbackRate : 1;

    const applyFrame = (now: number) => {
      const el = elementRef.current;
      if (!el) return;

      const anchor = anchorRef.current;
      const liveAudioMs = playerEngine.getLivePositionMs?.() ?? null;
      let targetMs: number;

      if (
        liveAudioMs !== null &&
        Number.isFinite(liveAudioMs) &&
        liveAudioMs >= 0 &&
        Math.abs(liveAudioMs - anchor.positionMs) <= 2500
      ) {
        targetMs = liveAudioMs;
      } else {
        const elapsedMs = Math.max(0, now - anchor.timestamp);
        targetMs = anchor.positionMs + elapsedMs * rate;
      }

      const clampedMs = Math.min(durationMs, Math.max(0, targetMs));
      anchor.lastAppliedMs = clampedMs;

      if (!jumpTimerRef.current) {
        el.style.transition = "none";
      }
      el.style.transform = formatTransform(clampedMs / durationMs, mode);
    };

    const tick = (now: number) => {
      if (!visible) {
        rafId = null;
        return;
      }
      applyFrame(now);
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (rafId !== null || !visible) return;
      rafId = requestAnimationFrame(tick);
    };

    const stop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    start();

    const unsubscribe = onWindowVisibilityChange((nextVisible) => {
      visible = nextVisible;
      if (nextVisible) {
        anchorRef.current.timestamp =
          typeof performance !== "undefined" ? performance.now() : 0;
        start();
      } else {
        stop();
      }
    });

    return () => {
      unsubscribe();
      stop();
    };
  }, [elementRef, isPlaying, durationMs, playbackRate, scrubProgress, mode]);
}

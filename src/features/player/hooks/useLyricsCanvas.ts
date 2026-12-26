import { useEffect, useRef, useState, type RefObject } from "react";
import type { Lyric } from "@braccato/parsers";
import { LyricsCanvasRenderer, type LyricsClock } from "@/features/lyrics";
import type {
  LyricsMotionMode,
  LyricsStyleId,
} from "@/features/lyrics/canvas/types";
import { DEFAULT_LYRICS_STYLE } from "@/features/lyrics/canvas/styles/catalog";
import { usePlayerStore } from "../store/playerStore";
import { playerEngine } from "../engine/playerEngine";
import { shouldReleaseTopPin, startsPinnedToTop } from "../ui/lyricsTopPin";
import { audioElement, createMediaClock } from "./mediaClock";
import { snapStage } from "./pixelSnap";

const SNAP_CHECK_MS = 250;

export interface ScrollEdges {
  atTop: boolean;
  atBottom: boolean;
}

export interface LyricsCanvasHandle {
  rendererRef: RefObject<LyricsCanvasRenderer | null>;
  edges: ScrollEdges;
  releasePin: () => void;
}

export interface LyricsCanvasRefs {
  host: RefObject<HTMLDivElement | null>;
  stage: RefObject<HTMLDivElement | null>;
  canvas: RefObject<HTMLCanvasElement | null>;
  live: RefObject<HTMLCanvasElement | null>;
  footer?: RefObject<HTMLDivElement | null>;
}

export function useLyricsCanvas(
  refs: LyricsCanvasRefs,
  lyrics: Lyric[],
  fogEnabled: boolean,
  clockOverride?: LyricsClock,
  textColor = "#ffffff",
  lyricsMotion: LyricsMotionMode = "smooth",
  lyricsStyle: LyricsStyleId = DEFAULT_LYRICS_STYLE,
  useCustomColor = false,
  lyricsScale = 1,
  textEffects?: {
    textGlow: boolean;
    glowSize: number;
    textShadow: boolean;
    shadowSize: number;
  },
): LyricsCanvasHandle {
  const rendererRef = useRef<LyricsCanvasRenderer | null>(null);
  const pinnedRef = useRef(false);
  const [edges, setEdges] = useState<ScrollEdges>({
    atTop: true,
    atBottom: false,
  });

  const releasePin = () => {
    if (!pinnedRef.current) return;
    pinnedRef.current = false;
    rendererRef.current?.setPinnedTop(false);
  };

  useEffect(() => {
    const host = refs.host.current;
    const stage = refs.stage.current;
    const canvas = refs.canvas.current;
    const live = refs.live.current;
    if (!host || !stage || !canvas || !live) return;
    const clock = clockOverride ?? createMediaClock();
    let lastFooterTransform = "";
    let lastFooterVisible: boolean | null = null;
    const renderer = new LyricsCanvasRenderer(
      canvas,
      live,
      clock,
      (atTop, atBottom) => setEdges({ atTop, atBottom }),
      // no footer, no room kept for it under the last line
      refs.footer &&
        ((y, left, visible) => {
          const footer = refs.footer?.current;
          if (!footer) return;
          const transform = `translate3d(${Math.round(left)}px, ${Math.round(y)}px, 0)`;
          if (transform !== lastFooterTransform) {
            lastFooterTransform = transform;
            footer.style.transform = transform;
          }
          if (visible !== lastFooterVisible) {
            lastFooterVisible = visible;
            footer.style.opacity = visible ? "1" : "0";
            footer.style.pointerEvents = visible ? "auto" : "none";
          }
        }),
    );
    rendererRef.current = renderer;
    const { status, positionMs } = usePlayerStore.getState();
    pinnedRef.current = !clockOverride && startsPinnedToTop(status, positionMs);
    renderer.setPinnedTop(pinnedRef.current);
    const pinnedAt = performance.now();

    let size = "";
    const snap = () => {
      const box = snapStage(host, stage);
      const next = `${box.width}x${box.height}@${box.dpr}`;
      if (next === size) return;
      size = next;
      renderer.resize(box.width, box.height, box.dpr);
    };
    const observer = new ResizeObserver(snap);
    observer.observe(host);
    const snapTimer = window.setInterval(snap, SNAP_CHECK_MS);

    const stopWatchingPlayer = clockOverride
      ? (clockOverride.subscribe?.(() => renderer.invalidate()) ?? (() => {}))
      : usePlayerStore.subscribe((state, previous) => {
          if (
            state.status === previous.status &&
            state.positionMs === previous.positionMs
          ) {
            return;
          }
          renderer.invalidate();
          if (!pinnedRef.current) return;
          const audio = audioElement();
          const release = shouldReleaseTopPin({
            status: playerEngine.getSnapshot().status,
            audioPaused: !audio || audio.paused,
            audioTimeMs: clock.timeMs(),
            pinnedForMs: performance.now() - pinnedAt,
          });
          if (release) {
            pinnedRef.current = false;
            renderer.setPinnedTop(false);
          }
        });

    return () => {
      stopWatchingPlayer();
      window.clearInterval(snapTimer);
      observer.disconnect();
      renderer.dispose();
      rendererRef.current = null;
    };
  }, [refs, clockOverride]);

  useEffect(() => {
    rendererRef.current?.setLyrics(lyrics);
  }, [lyrics]);

  useEffect(() => {
    rendererRef.current?.setFogEnabled(fogEnabled);
  }, [fogEnabled]);

  useEffect(() => {
    rendererRef.current?.setTextColor(textColor);
  }, [textColor]);

  useEffect(() => {
    rendererRef.current?.setLyricsMotion(lyricsMotion);
  }, [lyricsMotion]);

  useEffect(() => {
    rendererRef.current?.setLyricsStyle(lyricsStyle);
  }, [lyricsStyle]);

  useEffect(() => {
    rendererRef.current?.setUseCustomColor(useCustomColor);
  }, [useCustomColor]);

  useEffect(() => {
    rendererRef.current?.setLyricsScale(lyricsScale);
  }, [lyricsScale]);

  const textGlow = textEffects?.textGlow ?? false;
  const glowSize = textEffects?.glowSize ?? 0;
  const textShadow = textEffects?.textShadow ?? false;
  const shadowSize = textEffects?.shadowSize ?? 0;

  useEffect(() => {
    rendererRef.current?.setTextEffects({
      textGlow,
      glowSize,
      textShadow,
      shadowSize,
    });
  }, [textGlow, glowSize, textShadow, shadowSize]);

  return { rendererRef, edges, releasePin };
}

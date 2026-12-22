import { useEffect, useMemo, useRef, useState } from "react";
import type { Lyric } from "@braccato/parsers";
import { cn } from "@/shared/lib";
import { isWindowDraggingActive } from "@/shared/hooks";
import { LyricsReportMenu, type LyricsClock } from "@/features/lyrics";
import { useLyricsPopupPreferencesStore } from "@/features/lyrics/store/lyricsPopupPreferencesStore";
import { useLyricsCanvas } from "../hooks/useLyricsCanvas";
import { playerEngine } from "../engine/playerEngine";

const FREE_SCROLL_MS = 6000;
const LINE_DELTA_PX = 40;

export interface CanvasLyricsViewProps {
  lyrics: Lyric[];
  clock?: LyricsClock;
  onSeek?: (positionMs: number) => void;
  textColor?: string;
}

export function CanvasLyricsView({
  lyrics,
  clock,
  onSeek,
  textColor,
}: CanvasLyricsViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const liveRef = useRef<HTMLCanvasElement | null>(null);
  const refs = useMemo(
    () => ({
      host: hostRef,
      stage: stageRef,
      canvas: canvasRef,
      live: liveRef,
    }),
    [],
  );
  const freeTimerRef = useRef<number | null>(null);
  const [menuAt, setMenuAt] = useState<{ x: number; y: number } | null>(null);
  const textGlow = useLyricsPopupPreferencesStore((state) => state.textGlow);
  const glowSize = useLyricsPopupPreferencesStore((state) => state.glowSize);
  const lyricsColor = useLyricsPopupPreferencesStore(
    (state) => state.lyricsColor,
  );
  const useCustomLyricsColor = useLyricsPopupPreferencesStore(
    (state) => state.useCustomLyricsColor,
  );
  const effectiveLyricsColor = useCustomLyricsColor
    ? (textColor ?? lyricsColor)
    : "#ffffff";
  const { rendererRef, edges, releasePin } = useLyricsCanvas(
    refs,
    lyrics,
    true,
    clock,
    effectiveLyricsColor,
  );

  const clearFreeTimer = () => {
    if (freeTimerRef.current === null) return;
    window.clearTimeout(freeTimerRef.current);
    freeTimerRef.current = null;
  };

  const followAgain = () => {
    clearFreeTimer();
    rendererRef.current?.follow();
  };

  useEffect(() => clearFreeTimer, []);

  const handleWheel = (event: React.WheelEvent) => {
    const scale = event.deltaMode === 1 ? LINE_DELTA_PX : 1;
    releasePin();
    rendererRef.current?.wheel(event.deltaY * scale);
    clearFreeTimer();
    freeTimerRef.current = window.setTimeout(followAgain, FREE_SCROLL_MS);
  };

  const lineStartAt = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return rendererRef.current?.lineStartAt(event.clientY - rect.top) ?? null;
  };

  const handleClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (isWindowDraggingActive()) return;
    const startMs = lineStartAt(event);
    if (startMs === null) return;
    releasePin();
    if (onSeek) onSeek(startMs);
    else playerEngine.seek(startMs, true);
    followAgain();
  };

  const handleMouseMove = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const cursor = lineStartAt(event) === null ? "default" : "pointer";
    if (event.currentTarget.style.cursor !== cursor) {
      event.currentTarget.style.cursor = cursor;
    }
  };

  return (
    <div
      ref={hostRef}
      onContextMenu={(event) => {
        if (!event.currentTarget.contains(event.target as Node)) return;
        event.preventDefault();
        setMenuAt({ x: event.clientX, y: event.clientY });
      }}
      className="relative flex flex-col flex-1 w-full h-full min-h-0"
    >
      <div
        ref={stageRef}
        className="absolute top-0 left-0"
        style={{
          filter:
            textGlow && glowSize > 0
              ? `drop-shadow(0 0 ${glowSize}px ${effectiveLyricsColor}cc) drop-shadow(0 0 ${glowSize * 1.6}px ${effectiveLyricsColor}70)`
              : undefined,
        }}
      >
        <canvas
          ref={canvasRef}
          aria-hidden
          onWheel={handleWheel}
          onClick={handleClick}
          onMouseMove={handleMouseMove}
          className="absolute inset-0 block h-full w-full"
        />
        <canvas
          ref={liveRef}
          aria-hidden
          className="pointer-events-none absolute top-0 left-0 w-full"
        />
      </div>
      <>
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-[18%] backdrop-blur-xs transition-opacity duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] [mask-image:linear-gradient(to_bottom,black,transparent)]",
            edges.atTop ? "opacity-0" : "opacity-100",
          )}
        />
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-0 bottom-0 h-[26%] backdrop-blur-xs transition-opacity duration-[450ms] ease-[cubic-bezier(0.22,1,0.36,1)] [mask-image:linear-gradient(to_top,black,transparent)]",
            edges.atBottom ? "opacity-0" : "opacity-100",
          )}
        />
      </>
      <LyricsReportMenu position={menuAt} onClose={() => setMenuAt(null)} />
    </div>
  );
}

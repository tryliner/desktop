import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Lyric } from "@braccato/parsers";
import { useLyricsStore } from "@/features/lyrics";
import { playerEngine } from "../engine/playerEngine";
import { audioElement } from "./mediaClock";
import { usePlayerStore } from "../store/playerStore";

export interface TimingPreview {
  trackId: string;
  source: Lyric[];
  offsetMs: number;
}

export interface LyricCalibrationProps {
  trackId: string;
  source: Lyric[];
  preview: TimingPreview | null;
  onPreview: (preview: TimingPreview | null) => void;
}

export function useLyricCalibration({
  trackId,
  source,
  preview,
  onPreview,
}: LyricCalibrationProps) {
  const saved = useLyricsStore((s) => s.offsetMs);
  const playing = usePlayerStore((s) => s.status === "playing");
  const lines = useMemo(
    () => source.filter((line) => !line.isInstrumental && line.words.trim()),
    [source],
  );
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useState(0);
  const [invalid, setInvalid] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    if (host.current?.contains(document.activeElement))
      host.current.querySelector("button")?.focus();
    setOpen(false);
    setInvalid(false);
    onPreview(null);
  }, [onPreview]);
  useEffect(() => {
    close();
    return () => onPreview(null);
  }, [source, trackId, close, onPreview]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => {
      if (!host.current?.contains(event.target as Node)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open, close]);

  const line = lines[selection];
  const current =
    preview?.source === source && preview.trackId === trackId
      ? preview.offsetMs
      : null;
  const isCurrent = () =>
    useLyricsStore.getState().baseBraccatoLyrics === source &&
    usePlayerStore.getState().currentTrack?.id === trackId;
  const timed = lines.some((item) => item.startTimeMs || item.durationMs);

  function mark() {
    const audio = audioElement();
    if (
      !line ||
      !isCurrent() ||
      !audio ||
      audio.paused ||
      audio.ended ||
      !Number.isFinite(audio.currentTime)
    )
      return;
    const offsetMs = Math.round(audio.currentTime * 1000 - line.startTimeMs);
    const outside = Math.abs(offsetMs) > 60_000;
    setInvalid(outside);
    onPreview(outside ? null : { trackId, source, offsetMs });
  }

  function toggle() {
    if (open) return close();
    const now = (audioElement()?.currentTime ?? 0) * 1000;
    const next = lines.findIndex((item) => item.startTimeMs + saved >= now);
    setSelection(next < 0 ? lines.length - 1 : next);
    setOpen(true);
  }

  function select(index: number) {
    setSelection(index);
    setInvalid(false);
    onPreview(null);
  }

  function replay() {
    if (line && isCurrent())
      playerEngine.seek(
        Math.max(0, line.startTimeMs + (current ?? saved) - 2000),
        true,
      );
  }

  function save() {
    if (isCurrent() && current !== null)
      useLyricsStore.getState().setOffset(current);
    close();
  }

  return {
    host,
    open,
    playing,
    lines,
    timed,
    selection,
    invalid,
    current,
    saved,
    toggle,
    close,
    select,
    replay,
    mark,
    save,
  };
}

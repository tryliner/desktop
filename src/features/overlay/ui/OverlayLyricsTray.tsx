import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { TRACK_SWAP_EASE } from "@/features/player/ui/CrossfadeCover";
import type { OverlayLyricLine, OverlayLyrics } from "../contracts";
import type { LyricCursor } from "../lib/overlayLyrics";
import { PixelMascot } from "./PixelMascot";

/** how far the tray shows below the card; the window grows by this (electron/overlay.ts) */
export const LYRICS_TRAY_HEIGHT = 30;
// the part of the tray tucked under the card, so the card's rounded bottom sits on it
const TUCK = 16;
// the card's own height and the window's padding around it
const CARD_HEIGHT = 48;
const PADDING = 4;
// the text's inset from the tray's sides
const SIDE = 14;

const TRAY_SLIDE = { duration: 0.36, ease: TRACK_SWAP_EASE };
const LINE_SWAP = { duration: 0.3, ease: TRACK_SWAP_EASE };
// a line too long for the tray scrolls through while it is sung: it holds still this long at
// the start and the end, and a line with no next one is taken to last this long
const SCROLL_HOLD_MS = 700;
const LAST_LINE_MS = 5_000;

// Braccato-style syllable/word sweep tuning:
// A single 240%-wide gradient with a feathered transition between 42% and 58%:
// - backgroundPosition 100% -> visible slice [58.3%..100%] = 100% dim
// - backgroundPosition 0%   -> visible slice [0%..41.7%]   = 100% bright
// Sliding backgroundPosition 100% -> 0% never toggles color/clip and never dims at the end.
const SWEEP_GRADIENT =
  "linear-gradient(90deg, rgba(255, 255, 255, 1) 0%, rgba(255, 255, 255, 1) 42%, rgba(255, 255, 255, 0.42) 58%, rgba(255, 255, 255, 0.42) 100%)";
const INSTANT_FILL_MS = 140; // very short syllables/words snap bright immediately like Braccato
const CAMERA_SMOOTHING = 7.5; // exponential damping rate (1/s)

// the lyrics look of the fullscreen player (lyrics/canvas/fonts.ts), at tray size
const TEXT_CLASS =
  "font-montserrat text-[13px] font-[600] leading-[16px] tracking-[-0.01em]";

// text running past the tray's sides fades out instead of being cut
const EDGES_FADE =
  "linear-gradient(to right, transparent 0%, black 8%, black 92%, transparent 100%)";

export interface OverlayLyricsTrayProps {
  /** the tray is out (lyrics found for the track on screen) */
  open: boolean;
  lyrics: OverlayLyrics | null;
  cursor: LyricCursor;
  /** where playback is now (or the scrub), for scrolling a long line */
  positionMs: number;
  /** live high-frequency clock reader for 60fps word/syllable sweep */
  getPositionMs?: () => number;
  playing: boolean;
  /** the pixel mascot easter egg is switched on (overlay settings) */
  mascot?: boolean;
  /** the tray has slid back under the card: the window can shrink */
  onClosed: () => void;
}

/**
 * A black tray hugging the card from below with the line being sung. It slides down from under
 * the card when lyrics are found and back up when they are gone. Each new line comes in from
 * below while the old one leaves upwards. A line-timed line sits in the middle, or scrolls
 * through while sung when it is too long; with word timings the line slides word by word,
 * keeping the active word in the middle. Before the first line and in instrumental breaks three
 * dots breathe in the middle.
 */
export function OverlayLyricsTray({
  open,
  lyrics,
  cursor,
  positionMs,
  getPositionMs,
  playing,
  mascot = false,
  onClosed,
}: OverlayLyricsTrayProps) {
  const line = lyrics && cursor.line >= 0 ? lyrics.lines[cursor.line] : null;
  const next = lyrics && lyrics.lines[cursor.line + 1];
  const key = `${lyrics?.trackId ?? ""}:${cursor.line}`;

  return (
    <AnimatePresence onExitComplete={onClosed}>
      {open && (
        <motion.div
          key="lyrics-tray"
          aria-live="off"
          className="pointer-events-none absolute z-0 rounded-b-[16px] bg-black"
          style={{
            left: PADDING,
            right: PADDING,
            top: PADDING + CARD_HEIGHT - TUCK,
            height: TUCK + LYRICS_TRAY_HEIGHT - PADDING,
          }}
          initial={{ y: -LYRICS_TRAY_HEIGHT, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -LYRICS_TRAY_HEIGHT, opacity: 0 }}
          transition={TRAY_SLIDE}
        >
          <div
            className="absolute inset-x-0 bottom-0 overflow-hidden rounded-b-[16px]"
            style={{
              top: TUCK,
              maskImage: EDGES_FADE,
              WebkitMaskImage: EDGES_FADE,
            }}
          >
            <AnimatePresence initial={false}>
              <motion.div
                key={key}
                className="absolute inset-0 flex items-center justify-center"
                initial={{ y: 12, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -12, opacity: 0 }}
                transition={LINE_SWAP}
              >
                {line && line.text ? (
                  lyrics?.wordLevel && line.words ? (
                    <WordLine
                      line={line}
                      nextLineMs={next ? next.t : undefined}
                      positionMs={positionMs}
                      getPositionMs={getPositionMs}
                      playing={playing}
                    />
                  ) : (
                    <ScrollingLine
                      text={line.text}
                      startMs={line.t}
                      endMs={next ? next.t : line.t + LAST_LINE_MS}
                      positionMs={positionMs}
                      playing={playing}
                    />
                  )
                ) : (
                  <BreathingDots />
                )}
              </motion.div>
            </AnimatePresence>
          </div>
          {/* the easter egg: half off the tray's bottom left corner, in the window's margin */}
          {mascot && (
            <PixelMascot
              hopKey={key}
              dancing={playing}
              className="absolute z-10"
              style={{ left: -3, bottom: -6 }}
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * A line-timed line: in the middle when it fits; when it does not, it starts at the left and
 * scrolls to its end while it is sung (holding a moment at both ends), stopping on a pause.
 */
function ScrollingLine({
  text,
  startMs,
  endMs,
  positionMs,
  playing,
}: {
  text: string;
  startMs: number;
  endMs: number;
  positionMs: number;
  playing: boolean;
}) {
  const textRef = useRef<HTMLSpanElement>(null);
  const [overflow, setOverflow] = useState(0);

  useLayoutEffect(() => {
    const el = textRef.current;
    const room = (el?.parentElement?.clientWidth ?? 0) - SIDE * 2;
    setOverflow(el ? Math.max(0, el.scrollWidth - room) : 0);
  }, [text]);

  // the scroll runs between the holds; a short line scrolls over all of it
  const span = endMs - startMs;
  const hold = span > SCROLL_HOLD_MS * 3 ? SCROLL_HOLD_MS : 0;
  const from = startMs + hold;
  const to = Math.max(from + 1, endMs - hold);
  const progress = Math.min(1, Math.max(0, (positionMs - from) / (to - from)));
  const atNow = -overflow * progress;

  // playing: glide on to the end in the time left (after the start hold); paused: stay put
  const target = playing ? -overflow : atNow;
  const transition = playing
    ? {
        duration: Math.max(0, to - Math.max(positionMs, from)) / 1000,
        delay: Math.max(0, from - positionMs) / 1000,
        ease: "linear" as const,
      }
    : { duration: 0.2 };

  return (
    <div
      className={`flex w-full min-w-0 ${overflow > 0 ? "justify-start" : "justify-center"}`}
      style={{ paddingLeft: SIDE, paddingRight: SIDE }}
    >
      <motion.span
        ref={textRef}
        className={`block shrink-0 whitespace-nowrap text-white ${TEXT_CLASS}`}
        initial={false}
        animate={{ x: overflow > 0 ? target : 0 }}
        transition={overflow > 0 ? transition : { duration: 0 }}
      >
        {text}
      </motion.span>
    </div>
  );
}

interface PieceMetrics {
  left: number;
  width: number;
  startMs: number;
  endMs: number;
}

/**
 * Smooth Braccato-style word & syllable karaoke line:
 * - Each syllable/word fills left-to-right with a soft feathered gradient sweep at 60fps
 *   (updating DOM styles directly with zero per-frame React re-renders).
 * - Subtle vertical micro-lift while actively filling.
 * - Continuous exponentially-damped camera glide tracks the active sweep point smoothly
 *   instead of snapping word by word.
 */
function WordLine({
  line,
  nextLineMs,
  positionMs,
  getPositionMs,
  playing,
}: {
  line: OverlayLyricLine;
  nextLineMs?: number;
  positionMs: number;
  getPositionMs?: () => number;
  playing: boolean;
}) {
  const words = useMemo(() => line.words ?? [], [line.words]);
  const rowRef = useRef<HTMLDivElement>(null);
  const refs = useRef<(HTMLSpanElement | null)[]>([]);
  const metricsRef = useRef<{
    rowWidth: number;
    pieces: PieceMetrics[];
  }>({ rowWidth: 0, pieces: [] });
  const shiftRef = useRef<number | null>(null);
  const getPosRef = useRef(getPositionMs);
  getPosRef.current = getPositionMs;

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const pieces: PieceMetrics[] = words.map((w, index) => {
      const el = refs.current[index];
      const nextWord = words[index + 1];
      const fallbackEnd =
        nextWord && nextWord.t > w.t
          ? nextWord.t
          : nextLineMs && nextLineMs > w.t
            ? Math.min(nextLineMs, w.t + 900)
            : w.t + 450;
      const rawEnd = w.e > w.t ? w.e : fallbackEnd;
      // never let a syllable's end time bleed past the next syllable's start
      const endMs =
        nextWord && nextWord.t > w.t ? Math.min(rawEnd, nextWord.t) : rawEnd;
      return {
        left: el ? el.offsetLeft : 0,
        width: el ? el.offsetWidth : 0,
        startMs: w.t,
        endMs: Math.max(w.t, endMs),
      };
    });
    metricsRef.current = { rowWidth: row.offsetWidth, pieces };
    shiftRef.current = null;
  }, [line, words, nextLineMs]);

  useEffect(() => {
    const paint = (nowMs: number, dtSec: number, instant: boolean) => {
      const row = rowRef.current;
      const { rowWidth, pieces } = metricsRef.current;
      if (!row || pieces.length === 0) return;

      let focusX = pieces[0]!.left + pieces[0]!.width / 2;

      for (let i = 0; i < pieces.length; i += 1) {
        const el = refs.current[i];
        const m = pieces[i]!;
        if (!el) continue;

        const dur = m.endMs - m.startMs;
        const nextPiece = pieces[i + 1];
        let p: number;
        if (nowMs < m.startMs) {
          p = 0;
        } else if (
          dur <= INSTANT_FILL_MS ||
          nowMs >= m.endMs ||
          (nextPiece && nowMs >= nextPiece.startMs)
        ) {
          p = 1;
        } else {
          p = Math.min(1, Math.max(0, (nowMs - m.startMs) / dur));
        }

        el.style.backgroundPosition = `${((1 - p) * 100).toFixed(2)}% 0%`;
        if (p > 0 && p < 1) {
          const lift = Math.sin(p * Math.PI) * 1.1;
          el.style.transform = `translate3d(0, ${(-lift).toFixed(2)}px, 0)`;
          focusX = m.left + m.width * p;
        } else {
          el.style.transform = "translate3d(0, 0, 0)";
          if (p >= 1) focusX = m.left + m.width;
        }
      }

      const first = pieces[0]!;
      const last = pieces[pieces.length - 1]!;
      const minX = first.left + first.width / 2;
      const maxX = last.left + last.width / 2;
      const clampedX = Math.min(maxX, Math.max(minX, focusX));
      const targetShift = clampedX - rowWidth / 2;

      if (instant || shiftRef.current === null) {
        shiftRef.current = targetShift;
      } else {
        const alpha = 1 - Math.exp(-Math.min(dtSec, 0.1) * CAMERA_SMOOTHING);
        shiftRef.current += (targetShift - shiftRef.current) * alpha;
      }
      row.style.transform = `translate3d(${(-shiftRef.current).toFixed(2)}px, 0, 0)`;
    };

    const readNow = () => getPosRef.current?.() ?? positionMs;
    paint(readNow(), 0, shiftRef.current === null);

    if (!playing) return;

    let frameId = 0;
    let lastTime = performance.now();
    const tick = (ts: number) => {
      const dtSec = Math.max(0, (ts - lastTime) / 1000);
      lastTime = ts;
      paint(readNow(), dtSec, false);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [line, positionMs, playing]);

  return (
    <div
      ref={rowRef}
      className={`relative flex shrink-0 items-center whitespace-pre will-change-transform ${TEXT_CLASS}`}
    >
      {words.map((w, index) => (
        <span
          key={`${w.t}:${index}`}
          ref={(el) => {
            refs.current[index] = el;
          }}
          className="inline-block will-change-transform"
          style={{
            backgroundImage: SWEEP_GRADIENT,
            backgroundSize: "240% 100%",
            backgroundPosition: "100% 0%",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          {w.text}
        </span>
      ))}
    </div>
  );
}

/** before the first line and in instrumental breaks: three dots breathing in turn */
function BreathingDots() {
  return (
    <div className="flex items-center gap-[5px]" aria-hidden>
      {[0, 1, 2].map((index) => (
        <motion.span
          key={index}
          className="block h-[5px] w-[5px] rounded-full bg-white"
          animate={{ opacity: [0.25, 0.9, 0.25], scale: [0.85, 1.1, 0.85] }}
          transition={{
            duration: 1.4,
            repeat: Infinity,
            ease: "easeInOut",
            delay: index * 0.2,
          }}
        />
      ))}
    </div>
  );
}

import { useEffect, useState, useRef, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { SkipNext, SkipPrevious } from "@solar-icons/react";
import {
  PlayerMorphIcon,
  ICON_PLAY,
  ICON_PAUSE,
} from "@/features/player/ui/morphPlayerIcons";
import { HeartFill, HeartLine } from "@mingcute/react";
import {
  CrossfadeCover,
  TEXT_SWAP,
  TRACK_SWAP_EASE,
} from "@/features/player/ui/CrossfadeCover";
import { ScrollableText } from "@/shared/ui/ScrollableText";
import { useDisableButtonFocus } from "@/features/navigation/hooks/useDisableButtonFocus";
import type { OverlayAction, OverlayStatePayload } from "../contracts";
import {
  lyricCursor,
  sameCursor,
  type LyricCursor,
} from "../lib/overlayLyrics";
import { OverlayLyricsTray } from "./OverlayLyricsTray";
import { useShortcutsStore, matchesShortcut } from "@/features/shortcuts";
import { isLocalTrackId } from "@/shared/media/local/localTrackIds";

function sampledPositionMs({
  status,
  positionMs,
  positionAt,
  playbackRate,
}: Pick<
  OverlayStatePayload,
  "status" | "positionMs" | "positionAt" | "playbackRate"
>): number {
  if (status !== "playing" || typeof positionAt !== "number") {
    return positionMs;
  }
  const rate = playbackRate && playbackRate > 0 ? playbackRate : 1;
  return positionMs + Math.max(0, Date.now() - positionAt) * rate;
}

const OVERLAY_CARD_TRANSITION = {
  duration: 0.08,
  ease: [0.16, 1, 0.3, 1],
} as const;

// like, previous, play and next: one box and one icon size, so they sit evenly spaced
const CONTROL_CLASS =
  "flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg border-0 bg-transparent p-0 outline-none cursor-pointer transition-[color,transform] duration-150 active:scale-90";
const CONTROL_ICON = 18;
// the blurred backdrop changes slower than the cover tile: it fills the whole card
const BACKDROP_FADE = { duration: 0.7, ease: TRACK_SWAP_EASE };
// wheel scrubbing: 5 seconds a mouse notch, the seek sent once the wheel rests this long
const SCRUB_MS_PER_PIXEL = 50;
const SCRUB_SETTLE_MS = 220;
// on Windows an app-region drag zone is window frame to the system: the wheel and hover over
// it never reach the page, so there the card is a normal element and moves the window itself
const USES_POINTER_DRAG = window.linerElectron?.platform === "win32";

export function OverlayPlayer() {
  useDisableButtonFocus();

  const [state, setState] = useState<OverlayStatePayload>({
    status: "idle",
    track: null,
    positionMs: 0,
    durationMs: 0,
    volume: 1,
    isLiked: false,
  });

  const [isInfoHovered, setIsInfoHovered] = useState(false);
  const [clickThrough, setClickThrough] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [isShown, setIsShown] = useState(
    () => !window.linerElectron?.onOverlayVisibility,
  );

  const anchorPosRef = useRef(state.positionMs);
  const anchorTimeRef = useRef(performance.now());
  const [interpolatedPosMs, setInterpolatedPosMs] = useState(state.positionMs);
  const lastTrackIdRef = useRef<string | null>(null);

  const pullLatestState = useCallback(() => {
    window.linerElectron?.getOverlayInitialState?.().then((initial) => {
      if (initial) {
        const pos = sampledPositionMs(initial);
        anchorPosRef.current = pos;
        anchorTimeRef.current = performance.now();
        setInterpolatedPosMs(pos);
        setState(initial);
        if (typeof initial.clickThrough === "boolean") {
          setClickThrough(initial.clickThrough);
        }
        // the window may have been revealed before this page listened for it (a slow first
        // load): without this the timeline would stay still until the next show
        if (typeof initial.visible === "boolean") {
          setIsVisible(initial.visible);
          setIsShown(initial.visible);
        }
      }
    });
  }, []);

  useEffect(() => {
    pullLatestState();

    if (window.linerElectron?.onOverlayState) {
      const cleanupState = window.linerElectron.onOverlayState((newState) => {
        setState(newState);
        if (typeof newState.clickThrough === "boolean") {
          setClickThrough(newState.clickThrough);
        }
      });
      return cleanupState;
    }
  }, [pullLatestState]);

  useEffect(() => {
    const signal = setTimeout(() => window.linerElectron?.overlayReady?.(), 0);
    return () => clearTimeout(signal);
  }, []);

  useEffect(() => {
    void window.linerElectron?.getOverlaySettings?.().then((settings) => {
      if (typeof settings?.clickThrough === "boolean") {
        setClickThrough(settings.clickThrough);
      }
    });
    if (!window.linerElectron?.onOverlaySettingsChanged) return;
    return window.linerElectron.onOverlaySettingsChanged((patch) => {
      if (typeof patch.clickThrough === "boolean") {
        setClickThrough(patch.clickThrough);
      }
    });
  }, []);

  useEffect(() => {
    if (!window.linerElectron?.onOverlayVisibility) return;
    const cleanupVisibility = window.linerElectron.onOverlayVisibility(
      (visible) => {
        setIsVisible(visible);
        setIsShown(visible);
        if (visible) pullLatestState();
      },
    );
    return cleanupVisibility;
  }, [pullLatestState]);

  const sendAction = useCallback((action: OverlayAction) => {
    window.linerElectron?.sendOverlayAction?.(action);
  }, []);

  const isPlaying = state.status === "playing";
  const rate =
    state.playbackRate && state.playbackRate > 0 ? state.playbackRate : 1;
  const durationMs = Math.max(
    1,
    state.durationMs || state.track?.durationMs || 1,
  );

  const interpolatedPosRef = useRef(interpolatedPosMs);
  useEffect(() => {
    interpolatedPosRef.current = interpolatedPosMs;
  }, [interpolatedPosMs]);

  const {
    status: stateStatus,
    positionMs: statePositionMs,
    positionAt: statePositionAt,
    playbackRate: statePlaybackRate,
  } = state;
  const stateTrackId = state.track?.id;

  useEffect(() => {
    const syncedPos = sampledPositionMs({
      status: stateStatus,
      positionMs: statePositionMs,
      positionAt: statePositionAt,
      playbackRate: statePlaybackRate,
    });
    if (stateTrackId !== lastTrackIdRef.current) {
      lastTrackIdRef.current = stateTrackId ?? null;
      setInterpolatedPosMs(syncedPos);
      anchorPosRef.current = syncedPos;
      anchorTimeRef.current = performance.now();
      return;
    }

    if (stateStatus === "paused") {
      const pos = syncedPos > 0 ? syncedPos : interpolatedPosRef.current;
      setInterpolatedPosMs(pos);
      anchorPosRef.current = pos;
      anchorTimeRef.current = performance.now();
      return;
    }

    if (syncedPos > 0 || interpolatedPosRef.current === 0) {
      setInterpolatedPosMs(syncedPos);
      anchorPosRef.current = syncedPos;
      anchorTimeRef.current = performance.now();
    }
  }, [
    statePositionMs,
    statePositionAt,
    stateStatus,
    statePlaybackRate,
    stateTrackId,
  ]);

  // the track's synced lyrics (line- or word-level) and the line and word being sung
  const lyrics =
    state.lyrics && state.lyrics.trackId === stateTrackId ? state.lyrics : null;
  const lyricsRef = useRef(lyrics);
  lyricsRef.current = lyrics;
  const [cursor, setCursor] = useState<LyricCursor>({ line: -1, word: -1 });
  // re-renders only when the line or the word changes
  const updateCursor = useCallback((positionMs: number) => {
    setCursor((prev) => {
      const next = lyricCursor(lyricsRef.current, positionMs);
      return sameCursor(prev, next) ? prev : next;
    });
  }, []);

  useEffect(() => {
    if (!isPlaying || !isShown) return;
    let animId: number;

    const step = () => {
      const elapsed = performance.now() - anchorTimeRef.current;
      const current = Math.min(
        durationMs,
        anchorPosRef.current + elapsed * rate,
      );
      // lyrics follow every frame, words are short
      updateCursor(current);
      // like the mini player: the timeline moves once a second, each step eased in by the
      // fill's transition; inside the same second the state stays and nothing re-renders
      setInterpolatedPosMs((prev) =>
        Math.floor(prev / 1000) === Math.floor(current / 1000) ? prev : current,
      );
      animId = requestAnimationFrame(step);
    };
    animId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(animId);
      const elapsed = performance.now() - anchorTimeRef.current;
      anchorPosRef.current = Math.min(
        durationMs,
        anchorPosRef.current + elapsed * rate,
      );
      anchorTimeRef.current = performance.now();
    };
  }, [isPlaying, isShown, durationMs, rate, updateCursor]);

  const coverSrc = state.track?.coverUrl || state.track?.cover || "";
  // the shown position only moves once a second; seeks start from the exact one
  const livePosMs = useCallback(
    () =>
      Math.min(
        durationMs,
        anchorPosRef.current +
          (isPlaying ? (performance.now() - anchorTimeRef.current) * rate : 0),
      ),
    [durationMs, isPlaying, rate],
  );
  const currentPosMs = interpolatedPosMs;

  // scrolling over the card scrubs the timeline: the fill follows the wheel at once (and its
  // width transition smooths the steps), the seek itself goes out once the wheel rests
  const [scrubMs, setScrubMs] = useState<number | null>(null);
  const scrubRef = useRef<number | null>(null);
  const scrubTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (scrubTimerRef.current) clearTimeout(scrubTimerRef.current);
    },
    [],
  );
  // a new track drops a scrub begun on the old one
  useEffect(() => {
    if (scrubTimerRef.current) clearTimeout(scrubTimerRef.current);
    scrubTimerRef.current = null;
    scrubRef.current = null;
    setScrubMs(null);
  }, [stateTrackId]);

  const handleWheel = (event: React.WheelEvent) => {
    if (clickThrough || !state.track) return;
    // wheel up or right goes forward; a mouse notch (100px) moves 5 seconds
    const delta =
      Math.abs(event.deltaX) > Math.abs(event.deltaY)
        ? event.deltaX
        : -event.deltaY;
    if (delta === 0) return;
    const from = scrubRef.current ?? livePosMs();
    const next = Math.min(
      durationMs,
      Math.max(0, from + delta * SCRUB_MS_PER_PIXEL),
    );
    scrubRef.current = next;
    setScrubMs(next);
    if (scrubTimerRef.current) clearTimeout(scrubTimerRef.current);
    scrubTimerRef.current = setTimeout(() => {
      scrubTimerRef.current = null;
      const target = scrubRef.current;
      scrubRef.current = null;
      if (target === null) return;
      sendAction({ type: "seek", payload: { positionMs: target } });
      // play on from the new spot right away instead of waiting for the main window's answer
      anchorPosRef.current = target;
      anchorTimeRef.current = performance.now();
      setInterpolatedPosMs(target);
      setScrubMs(null);
    }, SCRUB_SETTLE_MS);
  };

  // the lyrics line outside the per-frame loop: paused, after a seek, while scrubbing, on new lyrics
  useEffect(() => {
    updateCursor(scrubMs ?? livePosMs());
  }, [scrubMs, interpolatedPosMs, lyrics, livePosMs, updateCursor]);

  // the lyrics tray is out while the card shows lyrics; the window grows before it slides out
  // and shrinks once it has slid back in (OverlayLyricsTray's onClosed)
  const trayOpen = Boolean(lyrics) && isVisible;
  useEffect(() => {
    if (trayOpen) sendAction({ type: "lyricsTray", payload: { open: true } });
  }, [trayOpen, sendAction]);
  const handleTrayClosed = useCallback(() => {
    sendAction({ type: "lyricsTray", payload: { open: false } });
  }, [sendAction]);

  // whole seconds while playing (as the mini player's TimelineSlider), the exact spot while scrubbing
  const shownPosMs = scrubMs ?? Math.floor(currentPosMs / 1000) * 1000;
  const progressRatio = Math.min(1, Math.max(0, shownPosMs / durationMs));

  // Keyboard Shortcuts (Miniplayer mode)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;

      const { miniplayer, volumeHoldRepeats } = useShortcutsStore.getState();

      // Sound up / down shortcuts
      if (matchesShortcut(e, miniplayer.volumeUp)) {
        e.preventDefault();
        if (e.repeat && !volumeHoldRepeats) return;
        sendAction({ type: "volumeUp" });
        return;
      }

      if (matchesShortcut(e, miniplayer.volumeDown)) {
        e.preventDefault();
        if (e.repeat && !volumeHoldRepeats) return;
        sendAction({ type: "volumeDown" });
        return;
      }

      // Switch to main app
      if (matchesShortcut(e, miniplayer.focusMainWindow)) {
        e.preventDefault();
        sendAction({ type: "focusMainWindow" });
        return;
      }

      // Playback toggle
      if (matchesShortcut(e, miniplayer.playPause)) {
        e.preventDefault();
        sendAction({ type: "togglePlay" });
        return;
      }

      // Seek left / right
      if (matchesShortcut(e, miniplayer.seekBackward)) {
        e.preventDefault();
        sendAction({
          type: "seek",
          payload: { positionMs: Math.max(0, livePosMs() - 5000) },
        });
        return;
      }

      if (matchesShortcut(e, miniplayer.seekForward)) {
        e.preventDefault();
        sendAction({
          type: "seek",
          payload: { positionMs: Math.min(durationMs, livePosMs() + 5000) },
        });
        return;
      }

      // Like
      if (matchesShortcut(e, miniplayer.likeTrack)) {
        e.preventDefault();
        if (!isLocalTrackId(stateTrackId)) sendAction({ type: "like" });
        return;
      }

      // Previous
      if (matchesShortcut(e, miniplayer.prevTrack)) {
        e.preventDefault();
        sendAction({ type: "prev" });
        return;
      }

      // Next
      if (matchesShortcut(e, miniplayer.nextTrack)) {
        e.preventDefault();
        sendAction({ type: "next" });
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [durationMs, livePosMs, sendAction, state.volume, stateTrackId]);

  // dragging the window by the card on Windows: the main process follows the cursor while the
  // button is down (see USES_POINTER_DRAG)
  const draggingRef = useRef(false);
  const endDrag = useCallback(() => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    sendAction({ type: "dragEnd" });
  }, [sendAction]);
  useEffect(() => {
    window.addEventListener("blur", endDrag);
    return () => {
      window.removeEventListener("blur", endDrag);
      endDrag();
    };
  }, [endDrag]);

  useEffect(() => {
    if (!clickThrough) return;
    endDrag();
    setIsInfoHovered(false);
  }, [clickThrough, endDrag]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (clickThrough || !USES_POINTER_DRAG || event.button !== 0) return;
    if ((event.target as Element).closest("button")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    sendAction({ type: "dragStart" });
  };

  const handleDoubleClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (clickThrough || state.openMainOnDoubleClick === false) return;
    if ((event.target as Element).closest("button")) return;
    sendAction({ type: "focusMainWindow" });
  };

  return (
    <div
      data-click-through={clickThrough ? "true" : "false"}
      className="relative flex h-screen w-screen select-none flex-col justify-start bg-transparent antialiased overflow-hidden font-sans p-1 m-0 border-0"
      style={
        USES_POINTER_DRAG || clickThrough
          ? undefined
          : ({ WebkitAppRegion: "drag" } as React.CSSProperties)
      }
    >
      {/* ── Main Overlay Card ── */}
      <motion.div
        initial={false}
        animate={{
          opacity: isVisible ? 1 : 0,
          scale: isVisible ? 1 : 0.92,
        }}
        transition={OVERLAY_CARD_TRANSITION}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onDoubleClick={handleDoubleClick}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onLostPointerCapture={endDrag}
        className={`relative z-10 flex w-full shrink-0 flex-col overflow-hidden rounded-[16px] bg-[#0d0d10]${clickThrough ? " pointer-events-none" : ""}`}
        style={{
          height: "48px",
          willChange: "transform, opacity",
          transformOrigin: "center center",
        }}
      >
        {/* the cover, blurred and dimmed, as the card's background; on a track change the new
            one fades in slowly over the old, so the whole card does not flash */}
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          {/* a blur fades the image's edges out; drawn 48px past the card on every side, those
              see-through edges are clipped away and each layer stays opaque, so stacked layers
              look the same as the one left after the crossfade (no darkening at its end) */}
          <div className="absolute -inset-[48px]">
            <CrossfadeCover
              url={coverSrc}
              sizes="96px"
              unoptimized
              placeholder={false}
              transition={BACKDROP_FADE}
              imageClassName="object-cover blur-[22px] saturate-[1.3] select-none"
            />
          </div>
          <div className="absolute inset-0 bg-black/45" />
        </div>

        {/* Background Progress Fill - Straight rectangular without rounding */}
        <div
          className="pointer-events-none absolute inset-y-0 left-0 z-[1] rounded-none"
          style={{
            backgroundColor: "rgba(255, 255, 255, 0.08)",
            width: `${progressRatio * 100}%`,
            // a second's step glides in like the mini player's (600ms); wheel steps follow quicker
            transition: `width ${scrubMs === null ? 600 : 200}ms cubic-bezier(0.22, 1, 0.36, 1)`,
          }}
        />

        {/* Content Row */}
        {/* like the mini player, the cover fills nearly the card's height, taller than the two
            text lines: 5px around it, its corner close to the card's (16 - 5) */}
        <div className="relative z-[2] flex h-full w-full items-center justify-between pl-[5px] pr-[10px]">
          {/* Left: Artwork + Track Info (Fully draggable to drag window) */}
          <div
            className="flex min-w-0 flex-1 items-center gap-[10px] overflow-hidden cursor-default pr-2"
            onMouseEnter={() => setIsInfoHovered(true)}
            onMouseLeave={() => setIsInfoHovered(false)}
          >
            <div className="relative h-[38px] w-[38px] shrink-0 overflow-hidden rounded-[10px] bg-[#16161a]">
              {/* the same crossfade as the mini player's cover */}
              {coverSrc ? (
                <CrossfadeCover
                  url={coverSrc}
                  sizes="38px"
                  unoptimized
                  placeholder={false}
                  imageClassName="object-cover pointer-events-none select-none"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-[11px] text-white/30 select-none">
                  ♪
                </div>
              )}
            </div>

            {/* as in the mini player: the old title and artist leave upwards while the new ones
                come in from below, in one grid cell so nothing reflows */}
            <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] overflow-hidden">
              <AnimatePresence initial={false}>
                <motion.div
                  key={state.track?.id ?? "none"}
                  className="col-start-1 row-start-1 flex min-w-0 flex-col justify-center"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={TEXT_SWAP}
                >
                  <ScrollableText
                    text={state.track?.title || "No track playing"}
                    isParentHovered={isInfoHovered}
                    className="text-body font-normal leading-[16px] text-white tracking-tight"
                  />
                  <ScrollableText
                    text={state.track?.artist || ""}
                    isParentHovered={isInfoHovered}
                    className="mt-[1px] text-[11px] font-light leading-[14px] text-white/50"
                  />
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Right: Like Button + Playback Controls (Previous, Play/Pause, Next) */}
          <div
            className="flex items-center gap-[2px] shrink-0 pl-1"
            style={{ WebkitAppRegion: "no-drag" } as React.CSSProperties}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {!isLocalTrackId(state.track?.id) && (
              <button
                type="button"
                tabIndex={-1}
                onMouseDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  sendAction({ type: "like" });
                }}
                className={`${CONTROL_CLASS} ${
                  state.isLiked
                    ? "text-accent-brand"
                    : "text-white/70 hover:text-white"
                }`}
                style={
                  state.isLiked && state.accent
                    ? { color: state.accent }
                    : undefined
                }
                aria-label={state.isLiked ? "Unlike" : "Like"}
              >
                {state.isLiked ? (
                  <HeartFill size={CONTROL_ICON} />
                ) : (
                  <HeartLine size={CONTROL_ICON} />
                )}
              </button>
            )}

            <button
              type="button"
              tabIndex={-1}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.stopPropagation();
                sendAction({ type: "prev" });
              }}
              className={`${CONTROL_CLASS} text-white/70 hover:text-white`}
              aria-label="Previous"
            >
              <SkipPrevious size={CONTROL_ICON} weight="Bold" />
            </button>

            <button
              type="button"
              tabIndex={-1}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.stopPropagation();
                sendAction({ type: "togglePlay" });
              }}
              className={`${CONTROL_CLASS} text-white`}
              aria-label={isPlaying ? "Pause" : "Play"}
            >
              <span
                className={`flex items-center justify-center transition-transform ${
                  isPlaying ? "" : "translate-x-[1px]"
                }`}
              >
                <PlayerMorphIcon
                  icon={isPlaying ? ICON_PAUSE : ICON_PLAY}
                  size={CONTROL_ICON + 2}
                />
              </span>
            </button>

            <button
              type="button"
              tabIndex={-1}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.stopPropagation();
                sendAction({ type: "next" });
              }}
              className={`${CONTROL_CLASS} text-white/70 hover:text-white`}
              aria-label="Next"
            >
              <SkipNext size={CONTROL_ICON} weight="Bold" />
            </button>
          </div>
        </div>
      </motion.div>

      <OverlayLyricsTray
        open={trayOpen}
        lyrics={lyrics}
        cursor={cursor}
        positionMs={scrubMs ?? livePosMs()}
        getPositionMs={() => scrubMs ?? livePosMs()}
        playing={isPlaying && isShown && scrubMs === null}
        mascot={state.mascot === true}
        onClosed={handleTrayClosed}
      />
    </div>
  );
}

export default OverlayPlayer;

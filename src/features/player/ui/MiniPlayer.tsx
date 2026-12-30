import { memo } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Sidebar,
  SkipNext,
  SkipPrevious,
  MaximizeSquare3,
  PlaybackSpeed,
  Tuning2,
  VolumeCross,
  VolumeSmall,
  VolumeLoud,
  Repeat,
  RepeatOne,
} from "@solar-icons/react";
import { HeartFill, HeartLine } from "@mingcute/react";
import { LuActivity } from "react-icons/lu";
import StatsForNerdsModal from "./StatsForNerdsModal";

import { PlayerMorphIcon, ICON_PLAY, ICON_PAUSE } from "./morphPlayerIcons";

import { usePlayerState } from "../hooks/usePlayerState";
import { playerEngine } from "../engine/playerEngine";
import { isRadioContext, nextRepeatMode } from "../engine/radioMode";
import { useTranslation } from "@/languages";
import { useIsTrackLiked, useToggleTrackLike } from "@/features/library/hooks";
import { usePlayerStore } from "../store/playerStore";
import { toVolumeGain, toVolumeLevel } from "../engine/volume";
import { SpeedPitchPicker } from "./SpeedPitchPicker";
import { EqualizerPicker } from "./EqualizerPicker";
import { isEqActive } from "../engine/equalizer";
import { TimelineSlider } from "./TimelineSlider";
import { useTheme } from "next-themes";
import { useHasPageBackdrop } from "@/features/settings/store/customizationStore";
import { useMotionPrefsStore } from "@/features/settings/store/motionPrefsStore";
import { ArtistAvatar, ArtistLink } from "@/features/artist";
import { isLocalTrackId } from "@/shared/media/local";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import { ExplicitBadge, ScrollableText } from "@/shared/ui";
import { useSongMenuItems } from "../hooks/useSongMenuItems";
import { CrossfadeCover, TEXT_SWAP } from "./CrossfadeCover";
import { ShuffleModeIcon, SmartShuffleBadge } from "./ShuffleModeIcon";

export interface MiniPlayerProps {
  onQueueOpenChange?: (open: boolean) => void;
  onQueueToggle?: () => void;
  onFullscreenOpen?: () => void;
  embedded?: boolean;
}

// the eq and speed icons grow a little while their popup is open. A css transition, not a
// framer motion.div: framer kept an inline transform on the icon, which put it on its own
// compositing layer inside the glass bar, and chromium drew the bar's backdrop blur around that
// layer as a hard-edged box when the button was hovered.
const ICON_POP_CLASS =
  "flex items-center justify-center transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]";

// the eq / speed popup opens like the search popup: its background grows out of the
// toggle that opened it and shrinks back into it, the content fades in on top.
// Critically damped (damping = 2 * sqrt(stiffness * mass)) so it doesn't overshoot.
const POPUP_SPRING = {
  type: "spring",
  stiffness: 520,
  damping: 41,
  mass: 0.8,
} as const;
// with the grow turned off in settings: the plain rise and fade they had before
const POPUP_SLIDE_HIDDEN = { opacity: 0, y: 10, scale: 0.985 } as const;
const POPUP_SLIDE_SHOWN = { opacity: 1, y: 0, scale: 1 } as const;
const POPUP_WIDTH = 300;
// mirrors bottom-[76px] on the popup
const POPUP_BOTTOM = 76;

/** where the popup sits, and the toggle's rect relative to the popup's bottom left */
interface PopupPlacement {
  style: React.CSSProperties;
  from: { left: number; bottom: number; width: number; height: number };
}

const NO_PLACEMENT: PopupPlacement = {
  style: {},
  from: { left: 0, bottom: 0, width: 0, height: 0 },
};

function PlayerPopup({
  placement,
  popupRef,
  children,
}: {
  placement: PopupPlacement;
  popupRef: React.Ref<HTMLDivElement>;
  children: React.ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const popupMorph = useMotionPrefsStore((state) => state.popupMorph);
  const morph = popupMorph && !reduceMotion;
  const collapsed = { ...placement.from, borderRadius: 8, opacity: 0 };
  const hidden = reduceMotion
    ? { opacity: 0 }
    : morph
      ? undefined
      : POPUP_SLIDE_HIDDEN;
  return (
    <motion.div
      ref={popupRef}
      initial={hidden ?? false}
      animate={hidden && (reduceMotion ? { opacity: 1 } : POPUP_SLIDE_SHOWN)}
      exit={hidden}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      className="absolute bottom-[76px] z-[92] prevent-seek"
      style={{ ...placement.style, width: POPUP_WIDTH }}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <motion.div
        aria-hidden="true"
        initial={morph ? collapsed : false}
        animate={{
          left: 0,
          bottom: 0,
          width: "100%",
          height: "100%",
          borderRadius: 14,
          opacity: 1,
        }}
        exit={
          morph
            ? {
                ...collapsed,
                transition: {
                  ...POPUP_SPRING,
                  opacity: { duration: 0.1, delay: 0.12 },
                },
              }
            : undefined
        }
        transition={{ ...POPUP_SPRING, opacity: { duration: 0.08 } }}
        className="absolute bg-bg-panel border border-border-primary/50"
      />
      <motion.div
        initial={morph ? { opacity: 0, filter: "blur(6px)" } : false}
        animate={{
          opacity: 1,
          filter: "blur(0px)",
          transition: { duration: 0.16, ease: "easeOut", delay: 0.07 },
        }}
        exit={
          morph
            ? {
                opacity: 0,
                filter: "blur(6px)",
                transition: { duration: 0.08, ease: "easeIn" },
              }
            : undefined
        }
        className="relative p-[16px]"
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

const VOLUME_WHEEL_STEP = 0.04;
const VOLUME_KEY_STEP = 0.05;
const DEFAULT_VOLUME_RESTORE = 0.7;

const clampVolumeLevel = (level: number) => Math.min(1, Math.max(0, level));

/**
 * Inline Spotify-style horizontal volume control: mute toggle button +
 * draggable/wheel-scrollable horizontal level bar.
 */
function HorizontalVolumeControl({
  volumeLevel,
  isLight,
  iconButtonClass,
  onInteract,
}: {
  volumeLevel: number;
  isLight: boolean;
  iconButtonClass: string;
  onInteract: () => void;
}) {
  const { t } = useTranslation();
  const trackRef = useRef<HTMLDivElement>(null);
  const restoreLevelRef = useRef(
    volumeLevel > 0 ? volumeLevel : DEFAULT_VOLUME_RESTORE,
  );
  const [dragLevel, setDragLevel] = useState<number | null>(null);
  const [isHovered, setIsHovered] = useState(false);

  const effectiveLevel = dragLevel ?? volumeLevel;
  const percent = Math.round(effectiveLevel * 100);
  const isActive = isHovered || dragLevel !== null;

  const applyLevel = useCallback((next: number) => {
    const clamped = clampVolumeLevel(next);
    if (clamped > 0) restoreLevelRef.current = clamped;
    playerEngine.setVolume(toVolumeGain(clamped));
    return clamped;
  }, []);

  const levelAt = useCallback(
    (clientX: number) => {
      const rect = trackRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return effectiveLevel;
      return clampVolumeLevel((clientX - rect.left) / rect.width);
    },
    [effectiveLevel],
  );

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    onInteract();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragLevel(applyLevel(levelAt(event.clientX)));
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (dragLevel === null) return;
    setDragLevel(applyLevel(levelAt(event.clientX)));
  };

  const handlePointerUp = () => {
    if (dragLevel === null) return;
    setDragLevel(null);
  };

  const handleWheel = (event: React.WheelEvent) => {
    event.stopPropagation();
    event.preventDefault();
    applyLevel(
      effectiveLevel +
        (event.deltaY < 0 ? VOLUME_WHEEL_STEP : -VOLUME_WHEEL_STEP),
    );
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const next =
      event.key === "ArrowRight" || event.key === "ArrowUp"
        ? effectiveLevel + VOLUME_KEY_STEP
        : event.key === "ArrowLeft" || event.key === "ArrowDown"
          ? effectiveLevel - VOLUME_KEY_STEP
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? 1
              : null;
    if (next === null) return;
    event.preventDefault();
    applyLevel(next);
  };

  const toggleMute = (event: React.MouseEvent) => {
    event.stopPropagation();
    onInteract();
    if (effectiveLevel > 0) {
      restoreLevelRef.current = effectiveLevel;
      applyLevel(0);
    } else {
      applyLevel(restoreLevelRef.current || DEFAULT_VOLUME_RESTORE);
    }
  };

  return (
    <div
      className="flex items-center gap-[4px]"
      onWheel={handleWheel}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <button
        type="button"
        aria-label="Volume"
        title={`${t("player.volume") || "Volume"}: ${percent}%`}
        className={`${iconButtonClass} !w-[28px]`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={toggleMute}
      >
        {effectiveLevel === 0 ? (
          <VolumeCross size={18} weight="Outline" />
        ) : effectiveLevel < 0.33 ? (
          <VolumeSmall size={18} weight="Outline" />
        ) : (
          <VolumeLoud size={18} weight="Outline" />
        )}
      </button>
      <div
        role="slider"
        tabIndex={0}
        aria-label={t("player.volume") || "Volume"}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        className="relative flex h-[20px] w-[80px] items-center cursor-pointer touch-none outline-none"
      >
        <motion.div
          ref={trackRef}
          initial={false}
          animate={{
            scaleY: isActive ? 1.5 : 1,
            backgroundColor: isActive
              ? isLight
                ? "rgba(0, 0, 0, 0.18)"
                : "rgba(255, 255, 255, 0.34)"
              : isLight
                ? "rgba(0, 0, 0, 0.1)"
                : "rgba(255, 255, 255, 0.18)",
          }}
          transition={{
            type: "spring",
            stiffness: 400,
            damping: 30,
            mass: 0.8,
          }}
          className="relative h-[4px] w-full overflow-hidden rounded-full origin-center"
        >
          <div
            className={`absolute inset-0 rounded-full transition-colors duration-200 ${
              isLight ? "bg-accent-brand-text" : "bg-accent-brand"
            }`}
            style={{
              transform: `translateX(${percent - 100}%)`,
            }}
          />
        </motion.div>
      </div>
    </div>
  );
}

function MiniPlayer({
  onQueueOpenChange,
  onQueueToggle,
  onFullscreenOpen,
  embedded = false,
}: MiniPlayerProps) {
  const player = usePlayerState();
  const { t } = useTranslation();
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme
    ? resolvedTheme === "light"
    : typeof document !== "undefined" &&
      document.documentElement.getAttribute("data-theme") === "light";
  const miniPlayerStyle = usePlayerStore((state) => state.miniPlayerStyle);
  const usesRoundedStyle = !embedded && miniPlayerStyle === "rounded";
  const hasPageBackdrop = useHasPageBackdrop();

  const coverUrl = player.currentTrack?.coverUrl || "";

  const [speedOpen, setSpeedOpen] = useState(false);
  const [speedPopupPlacement, setSpeedPopupPlacement] =
    useState<PopupPlacement>(NO_PLACEMENT);
  const [eqOpen, setEqOpen] = useState(false);
  const [eqPopupPlacement, setEqPopupPlacement] =
    useState<PopupPlacement>(NO_PLACEMENT);
  const miniPlayerRootRef = useRef<HTMLDivElement>(null);
  const speedPopupRef = useRef<HTMLDivElement>(null);
  const speedToggleRef = useRef<HTMLButtonElement>(null);
  const eqPopupRef = useRef<HTMLDivElement>(null);
  const eqToggleRef = useRef<HTMLButtonElement>(null);

  const currentTrack = player.currentTrack;
  const volumeLevel = toVolumeLevel(player.volume);
  const isLocal = isLocalTrackId(currentTrack?.id);
  const isLiked = useIsTrackLiked(currentTrack?.id);
  const eqActive = isEqActive(player.isEqEnabled, player.eqGains);
  const activeTrackOverride = player.currentTrack?.id
    ? player.trackAudioOverrides?.[player.currentTrack.id]
    : undefined;
  const hasTrackEqOverride = Boolean(activeTrackOverride?.eq);
  const hasTrackSpeedOverride = Boolean(activeTrackOverride?.speedPitch);
  const toggleLike = useToggleTrackLike();

  const handleLikeToggle = useCallback(() => {
    if (!currentTrack) return;
    toggleLike(currentTrack.id);
  }, [currentTrack, toggleLike]);

  const durationMs =
    player.durationMs > 0
      ? player.durationMs
      : (player.currentTrack?.durationMs ?? 0);

  const isPlaying = player.status === "playing";
  const isLoading = player.status === "loading";
  const trackTitle = player.currentTrack?.title ?? t("player.nothing_playing");
  const trackArtists = player.currentTrack?.artists ?? t("player.choose_track");

  const songMenuItems = useSongMenuItems({
    id: currentTrack?.id,
    title: currentTrack?.title ?? "",
    artists: currentTrack?.artists ?? "",
    artistId: currentTrack?.artistId,
    artistList: currentTrack?.artistList,
    coverUrl: currentTrack?.coverUrl ?? "",
    durationMs: currentTrack?.durationMs,
  });
  const [statsOpen, setStatsOpen] = useState(false);
  const trackMenuItems = useMemo(
    () => [
      ...songMenuItems.filter(
        (item) => item.id !== "like-track" && item.id !== "unlike-track",
      ),
      {
        id: "stats-for-nerds",
        label: t("player.stats_for_nerds"),
        icon: <LuActivity size={15} />,
        onClick: () => setStatsOpen(true),
      },
    ],
    [songMenuItems, t],
  );
  const [trackMenuPosition, setTrackMenuPosition] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const handleTrackContextMenu = useCallback(
    (event: React.MouseEvent) => {
      if (!currentTrack || trackMenuItems.length === 0) return;
      event.preventDefault();
      event.stopPropagation();
      setTrackMenuPosition({ x: event.clientX, y: event.clientY });
    },
    [currentTrack, trackMenuItems.length],
  );

  // off -> all (loop the whole queue/playlist) -> one (loop the track) -> off
  const repeatIcon = useMemo(() => {
    if (player.repeat === "one")
      return <RepeatOne size={18} weight="Outline" />;
    return <Repeat size={18} weight="Outline" />;
  }, [player.repeat]);
  const repeatLabel = t(`player.repeat_${player.repeat}`);
  const shuffleLabel =
    player.shuffleMode === "smart"
      ? t("player.shuffle_smart")
      : player.shuffle
        ? t("player.shuffle_on")
        : t("player.shuffle_off");

  const activeToggleClass =
    "bg-black/[0.06] dark:bg-white/[0.1] !text-text-primary";

  const iconButtonClass =
    "inline-flex h-[30px] w-[30px] items-center justify-center rounded-control text-text-secondary transition-colors duration-150 hover:bg-black/[0.05] dark:hover:bg-white/[0.09] hover:text-text-primary active:scale-[0.96] border-none bg-transparent cursor-pointer";

  // measured in the click handler, before the popup mounts: positioning it in an
  // effect afterwards moved it on its first open, and framer flew the active
  // preset / tab pills in from the unpositioned spot outside the card
  const popupPlacementFor = (toggle: HTMLElement | null): PopupPlacement => {
    const root = miniPlayerRootRef.current;
    if (!toggle || !root) return NO_PLACEMENT;
    const toggleRect = toggle.getBoundingClientRect();
    const rootRect = root.getBoundingClientRect();
    const btnW = toggleRect.width;
    const right = Math.max(
      8,
      rootRect.right - toggleRect.right + (btnW - POPUP_WIDTH) / 2,
    );
    const popupLeft = rootRect.right - right - POPUP_WIDTH;
    const popupBottom = rootRect.bottom - POPUP_BOTTOM;
    return {
      style: { right },
      from: {
        left: toggleRect.left - popupLeft,
        bottom: popupBottom - toggleRect.bottom,
        width: toggleRect.width,
        height: toggleRect.height,
      },
    };
  };

  useEffect(() => {
    const onDocumentPointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) {
        return;
      }

      if (speedOpen) {
        const clickedSpeedPopup = speedPopupRef.current?.contains(target);
        const clickedSpeedToggle = speedToggleRef.current?.contains(target);
        if (!clickedSpeedPopup && !clickedSpeedToggle) {
          setSpeedOpen(false);
        }
      }

      if (eqOpen) {
        const clickedEqPopup = eqPopupRef.current?.contains(target);
        const clickedEqToggle = eqToggleRef.current?.contains(target);
        if (!clickedEqPopup && !clickedEqToggle) {
          setEqOpen(false);
        }
      }
    };

    const onDocumentKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (speedOpen) {
          event.preventDefault();
          event.stopPropagation();
          setSpeedOpen(false);
        }
        if (eqOpen) {
          event.preventDefault();
          event.stopPropagation();
          setEqOpen(false);
        }
      }
    };

    document.addEventListener("mousedown", onDocumentPointerDown, true);
    document.addEventListener("keydown", onDocumentKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onDocumentPointerDown, true);
      document.removeEventListener("keydown", onDocumentKeyDown, true);
    };
  }, [eqOpen, speedOpen]);

  return (
    <div
      ref={miniPlayerRootRef}
      className="relative h-[66px] w-full select-none"
    >
      <AnimatePresence>
        {speedOpen && (
          <PlayerPopup
            key="speed-popup"
            popupRef={speedPopupRef}
            placement={speedPopupPlacement}
          >
            <SpeedPitchPicker onClose={() => setSpeedOpen(false)} />
          </PlayerPopup>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {eqOpen && (
          <PlayerPopup
            key="eq-popup"
            popupRef={eqPopupRef}
            placement={eqPopupPlacement}
          >
            <EqualizerPicker />
          </PlayerPopup>
        )}
      </AnimatePresence>

      <div
        className={`relative h-[66px] w-full overflow-hidden ${
          usesRoundedStyle
            ? "rounded-full border-[0.5px] border-border-tertiary bg-bg-primary"
            : embedded
              ? `rounded-[14px] ${
                  hasPageBackdrop
                    ? "bg-bg-glass backdrop-blur-[48px] backdrop-saturate-150"
                    : "bg-bg-primary"
                }`
              : "rounded-3xl border-[0.5px] border-border-tertiary bg-bg-primary"
        }`}
      >
        <div
          className={`relative grid h-full pointer-events-none ${
            embedded
              ? "grid-cols-[280px_minmax(0,1fr)_280px]"
              : "grid-cols-[286px_minmax(0,1fr)_286px]"
          }`}
        >
          <div
            className="flex h-full items-center gap-[12px] pl-[8px] pr-[12px] pointer-events-none cursor-default"
            onContextMenu={handleTrackContextMenu}
          >
            {trackMenuPosition && (
              <div className="absolute h-0 w-0 pointer-events-auto">
                <DropdownMenu
                  trigger={<span />}
                  items={trackMenuItems}
                  open
                  onOpenChange={(open) => {
                    if (!open) setTrackMenuPosition(null);
                  }}
                  position={trackMenuPosition}
                />
              </div>
            )}
            <div
              role="button"
              tabIndex={0}
              aria-label="Open player"
              className="relative h-[50px] w-[50px] shrink-0 overflow-hidden rounded-[8px] cursor-pointer pointer-events-auto prevent-seek"
              onClick={onFullscreenOpen}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <CrossfadeCover url={coverUrl} />
            </div>
            {/* old title and artist leave upwards while the new ones come in
                from below; both share one grid cell so nothing reflows */}
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] pointer-events-none">
              <AnimatePresence initial={false}>
                <motion.div
                  key={player.currentTrack?.id ?? "none"}
                  className="col-start-1 row-start-1 flex min-w-0 flex-col"
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={TEXT_SWAP}
                >
                  <p
                    className="m-0 flex min-w-0 items-center gap-[6px] text-[15px] font-[400] text-text-primary pointer-events-none"
                    style={{
                      lineHeight: "17px",
                      letterSpacing: "0",
                    }}
                  >
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label="Open player"
                      className="block min-w-0 cursor-pointer pointer-events-auto prevent-seek"
                      onClick={onFullscreenOpen}
                      onPointerDown={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          onFullscreenOpen?.();
                        }
                      }}
                    >
                      <ScrollableText text={trackTitle} />
                    </span>
                    {currentTrack?.isSmartShuffle && (
                      <SmartShuffleBadge
                        size={12}
                        className="pointer-events-auto"
                      />
                    )}
                  </p>
                  <p
                    className="m-0 mt-[3px] flex min-w-0 items-center gap-[5px] text-body font-[300] text-text-tertiary pointer-events-none"
                    style={{
                      lineHeight: "15px",
                    }}
                  >
                    {player.currentTrack?.explicit && (
                      <ExplicitBadge size="md" className="-translate-y-px" />
                    )}
                    {!isLocal && (
                      <ArtistAvatar
                        artistId={player.currentTrack?.artistId}
                        artistList={player.currentTrack?.artistList}
                        size={15}
                        className="-translate-y-px"
                      />
                    )}
                    <ArtistLink
                      name={trackArtists}
                      artistId={player.currentTrack?.artistId}
                      artistList={player.currentTrack?.artistList}
                      plain={isLocal}
                      className="text-text-tertiary pointer-events-auto"
                    />
                  </p>
                </motion.div>
              </AnimatePresence>
            </div>
            {!isLocal && (
              <button
                type="button"
                aria-label={isLiked ? "Unlike" : "Like"}
                className={`${iconButtonClass} shrink-0 transition-colors duration-150 pointer-events-auto prevent-seek ${
                  isLiked
                    ? "text-accent-brand-text"
                    : "text-text-secondary hover:text-text-primary"
                }`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={handleLikeToggle}
                style={{ cursor: "pointer" }}
              >
                {isLiked ? <HeartFill size={20} /> : <HeartLine size={20} />}
              </button>
            )}
          </div>

          <div className="col-start-2 flex h-full flex-col items-center justify-center gap-[2px] px-[16px] pointer-events-none">
            <div
              className="pointer-events-auto flex items-center gap-[8px] prevent-seek cursor-default"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label={shuffleLabel}
                title={shuffleLabel}
                className={`relative ${iconButtonClass} ${
                  player.shuffleMode === "smart"
                    ? "!text-accent-brand-text"
                    : player.shuffle
                      ? "!text-text-primary"
                      : ""
                }`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => playerEngine.cycleShuffleMode()}
              >
                <ShuffleModeIcon mode={player.shuffleMode} size={17} />
                {player.shuffle && (
                  <span className="absolute bottom-[2px] h-[3.5px] w-[3.5px] rounded-full bg-current" />
                )}
              </button>
              <button
                type="button"
                aria-label="Previous track"
                className={`${iconButtonClass} !h-[32px] !w-[32px] text-text-secondary hover:text-text-primary`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  void playerEngine.skipPrevious();
                }}
                style={{ cursor: "pointer" }}
              >
                <SkipPrevious size={20} weight="Bold" />
              </button>
              <button
                type="button"
                aria-label={isPlaying ? "Pause" : "Play"}
                className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full bg-btn-primary-bg text-btn-primary-text transition-all duration-150 ease-out hover:scale-105 active:scale-[0.96] border-none cursor-pointer shadow-sm"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  void playerEngine.togglePlayPause();
                }}
                style={{ cursor: "pointer" }}
              >
                {/* keep the morph icon mounted through the loading state
                    (spinner overlays it) — swapping it out on "loading" would
                    remount MorphIcon when the track starts, which skips the
                    play -> pause morph animation. */}
                <span className="relative flex h-[16px] w-[16px] items-center justify-center">
                  <span
                    className={`absolute inset-0 flex items-center justify-center ${
                      isLoading ? "opacity-0" : ""
                    } transition-transform ${
                      isPlaying ? "" : "translate-x-[0.5px]"
                    }`}
                  >
                    <PlayerMorphIcon
                      icon={isPlaying ? ICON_PAUSE : ICON_PLAY}
                      size={16}
                    />
                  </span>
                  {isLoading && (
                    <span
                      className="absolute h-[16px] w-[16px] animate-spin rounded-full border-[2px] border-current border-t-transparent"
                      aria-label="Loading playback"
                    />
                  )}
                </span>
              </button>
              <button
                type="button"
                aria-label="Next track"
                className={`${iconButtonClass} !h-[32px] !w-[32px] text-text-secondary hover:text-text-primary`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  void playerEngine.skipNext();
                }}
                style={{ cursor: "pointer" }}
              >
                <SkipNext size={20} weight="Bold" />
              </button>
              <button
                type="button"
                aria-label={repeatLabel}
                title={repeatLabel}
                className={`relative ${iconButtonClass} ${
                  player.repeat !== "off" ? "!text-text-primary" : ""
                }`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() =>
                  playerEngine.setRepeat(
                    // radio has no repeat-all: it refills instead of looping
                    nextRepeatMode(
                      player.repeat,
                      isRadioContext(player.playbackContext),
                    ),
                  )
                }
              >
                {repeatIcon}
                {player.repeat !== "off" && (
                  <span className="absolute bottom-[2px] h-[3.5px] w-[3.5px] rounded-full bg-current" />
                )}
              </button>
            </div>
            <div
              className="pointer-events-auto w-full max-w-[460px] prevent-seek"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <TimelineSlider
                positionMs={player.positionMs}
                durationMs={durationMs}
                onSeek={(pos) => playerEngine.seek(pos)}
                size="xs"
                showTime
                className="!h-[14px]"
                fillClassName={
                  isLight ? "bg-accent-brand-text" : "bg-accent-brand"
                }
                trackBg={
                  isLight ? "rgba(0, 0, 0, 0.1)" : "rgba(255, 255, 255, 0.18)"
                }
                trackActiveBg={
                  isLight ? "rgba(0, 0, 0, 0.18)" : "rgba(255, 255, 255, 0.34)"
                }
              />
            </div>
          </div>

          <div className="col-start-3 flex h-full items-center pl-[10px] pr-[12px] pointer-events-none">
            <div
              className="ml-auto flex items-center gap-[4px] pointer-events-auto prevent-seek cursor-default"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                ref={eqToggleRef}
                type="button"
                aria-label={t("player.equalizer")}
                title={t("player.equalizer")}
                className={`${iconButtonClass} ${
                  eqOpen || eqActive ? activeToggleClass : ""
                }`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setSpeedOpen(false);
                  onQueueOpenChange?.(false);
                  if (!eqOpen)
                    setEqPopupPlacement(popupPlacementFor(eqToggleRef.current));
                  setEqOpen((prev) => !prev);
                }}
                style={{ cursor: "pointer" }}
              >
                <span
                  className={`relative ${ICON_POP_CLASS} ${eqOpen ? "scale-[1.08]" : ""}`}
                >
                  <Tuning2 size={18} weight={eqActive ? "Bold" : "Outline"} />
                  {hasTrackEqOverride && (
                    <span className="absolute -right-[2px] -top-[2px] h-[5px] w-[5px] rounded-full bg-accent-primary" />
                  )}
                </span>
              </button>
              <button
                ref={speedToggleRef}
                type="button"
                aria-label="Speed and Pitch"
                title={`${t("player.speed_pitch")}: x${(player.playbackRate ?? 1).toFixed(2)}`}
                className={`${iconButtonClass} ${
                  speedOpen ||
                  Math.abs((player.playbackRate ?? 1) - 1) > 0.001 ||
                  Math.abs(player.pitchSemitones ?? 0) > 0.001
                    ? activeToggleClass
                    : ""
                }`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setEqOpen(false);
                  onQueueOpenChange?.(false);
                  if (!speedOpen)
                    setSpeedPopupPlacement(
                      popupPlacementFor(speedToggleRef.current),
                    );
                  setSpeedOpen((prev) => !prev);
                }}
                style={{ cursor: "pointer" }}
              >
                <span
                  className={`relative ${ICON_POP_CLASS} ${speedOpen ? "scale-[1.08]" : ""}`}
                >
                  <PlaybackSpeed
                    size={18}
                    weight={
                      Math.abs((player.playbackRate ?? 1) - 1) > 0.001 ||
                      Math.abs(player.pitchSemitones ?? 0) > 0.001
                        ? "Bold"
                        : "Outline"
                    }
                  />
                  {hasTrackSpeedOverride && (
                    <span className="absolute -right-[2px] -top-[2px] h-[5px] w-[5px] rounded-full bg-accent-primary" />
                  )}
                </span>
              </button>
              <button
                type="button"
                aria-label={t("player.queue")}
                title={t("player.queue")}
                className={iconButtonClass}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setSpeedOpen(false);
                  setEqOpen(false);
                  onQueueToggle?.();
                }}
                style={{ cursor: "pointer" }}
              >
                <Sidebar size={18} weight="Outline" />
              </button>
              <HorizontalVolumeControl
                volumeLevel={volumeLevel}
                isLight={isLight}
                iconButtonClass={iconButtonClass}
                onInteract={() => {
                  setSpeedOpen(false);
                  setEqOpen(false);
                }}
              />
              <button
                type="button"
                aria-label={t("player.open_player")}
                title={t("player.open_player")}
                className={iconButtonClass}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => {
                  setSpeedOpen(false);
                  setEqOpen(false);
                  onFullscreenOpen?.();
                }}
              >
                <MaximizeSquare3 size={18} weight="Outline" />
              </button>
            </div>
          </div>
        </div>
      </div>
      <StatsForNerdsModal
        open={statsOpen}
        onClose={() => setStatsOpen(false)}
      />
    </div>
  );
}

export default memo(MiniPlayer);

import { memo } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Sidebar,
  SkipNext,
  SkipPrevious,
  MaximizeSquare3,
  PlaybackSpeed,
  Tuning2,
  Repeat,
  RepeatOne,
  Shuffle,
} from "@solar-icons/react";
import { HeartFill, HeartLine } from "@mingcute/react";
import { LuActivity } from "react-icons/lu";
import StatsForNerdsModal from "./StatsForNerdsModal";

import {
  PlayerMorphIcon,
  ICON_PLAY,
  ICON_PAUSE,
} from "@/shared/ui/morphPlayerIcons";

import { useOutputNear } from "@/shared/playback/link";
import { useSound } from "@/shared/playback/link/useSound";
import { usePlayerState } from "@/shared/playback/usePlayerState";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import {
  isRadioContext,
  nextRepeatMode,
} from "@/shared/playback/engine/radioMode";
import { useTranslation } from "@/languages";
import { useIsTrackLiked } from "@/shared/library/useIsTrackLiked";
import { useToggleTrackLike } from "@/shared/library/useLikedTracks";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import { toVolumeLevel } from "@/shared/playback/engine/volume";
import { SpeedPitchPicker } from "./SpeedPitchPicker";
import { CoverWithOutput } from "./OutputBadge";
import { DeviceIcon, OutputLabel, useRemoteOutput } from "./OutputDevice";
import { OutputPicker } from "./OutputPicker";
import { EqualizerPicker } from "./EqualizerPicker";
import { isEqActive } from "@/shared/playback/engine/equalizer";
import { TimelineSlider } from "./TimelineSlider";
import { useTheme } from "next-themes";
import { useHasPageBackdrop } from "@/shared/preferences/customizationStore";
import { ArtistAvatar, ArtistLink } from "@/entities/artist";
import { isLocalTrackId } from "@/shared/media/local";
import DropdownMenu from "@/shared/ui/DropdownMenu";
import { ExplicitBadge, ScrollableText } from "@/shared/ui";
import { useSongMenuItems } from "../hooks/useSongMenuItems";
import { CrossfadeCover, TEXT_SWAP } from "@/entities/cover";

export interface MiniPlayerProps {
  onQueueOpenChange?: (open: boolean) => void;
  onQueueToggle?: () => void;
  onFullscreenOpen?: () => void;
  embedded?: boolean;
}

const OUTPUT_SPRING = {
  type: "spring",
  stiffness: 520,
  damping: 41,
  mass: 0.8,
} as const;

const OUTPUT_FADE = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.18, ease: "easeOut" },
} as const;

const ICON_POP_CLASS =
  "flex items-center justify-center transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]";

import {
  PlayerPopup,
  NO_PLACEMENT,
  POPUP_WIDTH,
  POPUP_BOTTOM,
  type PopupPlacement,
} from "./PlayerPopup";
import { HorizontalVolumeControl } from "./HorizontalVolumeControl";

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
  const speedLocked = usePlayerStore((s) => s.roomSpeedLocked === true);
  useEffect(() => {
    if (speedLocked) setSpeedOpen(false);
  }, [speedLocked]);
  const [speedPopupPlacement, setSpeedPopupPlacement] =
    useState<PopupPlacement>(NO_PLACEMENT);
  const [eqOpen, setEqOpen] = useState(false);
  const [eqPopupPlacement, setEqPopupPlacement] =
    useState<PopupPlacement>(NO_PLACEMENT);
  const outputNear = useOutputNear();
  const remoteOutput = useRemoteOutput();
  const { sound, ready: soundReady } = useSound();
  const speedActive =
    Math.abs(sound.rate - 1) > 0.001 || Math.abs(sound.pitch) > 0.001;
  const [outputOpen, setOutputOpen] = useState(false);
  const [outputPopupPlacement, setOutputPopupPlacement] =
    useState<PopupPlacement>(NO_PLACEMENT);
  const outputPopupRef = useRef<HTMLDivElement>(null);
  const outputToggleRef = useRef<HTMLButtonElement>(null);
  const outputPillRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!outputNear) setOutputOpen(false);
  }, [outputNear]);
  useEffect(() => {
    if (soundReady) return;
    setEqOpen(false);
    setSpeedOpen(false);
  }, [soundReady]);
  const miniPlayerRootRef = useRef<HTMLDivElement>(null);
  const speedPopupRef = useRef<HTMLDivElement>(null);
  const speedToggleRef = useRef<HTMLButtonElement>(null);
  const eqPopupRef = useRef<HTMLDivElement>(null);
  const eqToggleRef = useRef<HTMLButtonElement>(null);

  const currentTrack = player.currentTrack;
  const volumeLevel = toVolumeLevel(player.volume);
  const isLocal = isLocalTrackId(currentTrack?.id);
  const isLiked = useIsTrackLiked(currentTrack?.id);
  const eqActive = isEqActive(sound.eq.on, sound.eq.gains);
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

  const repeatIcon = useMemo(() => {
    if (player.repeat === "one")
      return <RepeatOne size={18} weight="Outline" />;
    return <Repeat size={18} weight="Outline" />;
  }, [player.repeat]);
  const repeatLabel = t(`player.repeat_${player.repeat}`);

  const activeToggleClass =
    "bg-black/[0.06] dark:bg-white/[0.1] !text-text-primary";

  const iconButtonClass =
    "inline-flex h-[30px] w-[30px] items-center justify-center rounded-control text-text-secondary transition-colors duration-150 hover:bg-black/[0.05] dark:hover:bg-white/[0.09] hover:text-text-primary active:scale-[0.96] border-none bg-transparent cursor-pointer";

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

  const toggleOutput = (toggle: HTMLElement | null) => {
    setSpeedOpen(false);
    setEqOpen(false);
    onQueueOpenChange?.(false);
    if (!outputOpen) setOutputPopupPlacement(popupPlacementFor(toggle));
    setOutputOpen((prev) => !prev);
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

      if (
        outputOpen &&
        !outputPopupRef.current?.contains(target) &&
        !outputToggleRef.current?.contains(target) &&
        !outputPillRef.current?.contains(target)
      )
        setOutputOpen(false);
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
        if (outputOpen) {
          event.preventDefault();
          event.stopPropagation();
          setOutputOpen(false);
        }
      }
    };

    document.addEventListener("mousedown", onDocumentPointerDown, true);
    document.addEventListener("keydown", onDocumentKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onDocumentPointerDown, true);
      document.removeEventListener("keydown", onDocumentKeyDown, true);
    };
  }, [eqOpen, outputOpen, speedOpen]);

  return (
    <div
      ref={miniPlayerRootRef}
      className="relative h-[66px] w-full select-none"
    >
      <AnimatePresence>
        {speedOpen && !speedLocked && (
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

      <AnimatePresence>
        {outputOpen && outputNear && (
          <PlayerPopup
            key="output-popup"
            popupRef={outputPopupRef}
            placement={outputPopupPlacement}
          >
            <OutputPicker />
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
              className="relative h-[50px] w-[50px] shrink-0 cursor-pointer pointer-events-auto prevent-seek"
              onClick={onFullscreenOpen}
              onPointerDown={(e) => e.stopPropagation()}
            >
              <CoverWithOutput>
                <CrossfadeCover url={coverUrl} />
              </CoverWithOutput>
            </div>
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
            <fieldset
              disabled={player.transportLocked}
              className="pointer-events-auto m-0 flex items-center gap-[8px] border-0 p-0 prevent-seek cursor-default disabled:opacity-35 disabled:[&>button]:pointer-events-none"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label="Shuffle"
                title={
                  player.shuffle
                    ? t("player.shuffle_on")
                    : t("player.shuffle_off")
                }
                className={`relative ${iconButtonClass} ${
                  player.shuffle ? "!text-text-primary" : ""
                }`}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => playerEngine.setShuffle(!player.shuffle)}
              >
                <Shuffle size={17} weight="Outline" />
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
            </fieldset>
            <div
              className="pointer-events-auto w-full max-w-[460px] prevent-seek"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <TimelineSlider
                disabled={player.transportLocked}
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
                disabled={!soundReady}
                className={`${iconButtonClass} disabled:opacity-40 disabled:cursor-not-allowed ${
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
                style={{ cursor: soundReady ? "pointer" : "not-allowed" }}
              >
                <span
                  className={`relative ${ICON_POP_CLASS} ${eqOpen ? "scale-[1.08]" : ""}`}
                >
                  <Tuning2 size={18} weight={eqActive ? "Bold" : "Outline"} />
                  {sound.eq.own && (
                    <span className="absolute -right-[2px] -top-[2px] h-[5px] w-[5px] rounded-full bg-accent-primary" />
                  )}
                </span>
              </button>
              <button
                ref={speedToggleRef}
                type="button"
                aria-label={t("player.speed_pitch")}
                disabled={speedLocked || !soundReady}
                title={
                  speedLocked
                    ? t("player.room.control_forbidden")
                    : `${t("player.speed_pitch")}: x${sound.rate.toFixed(2)}`
                }
                className={`${iconButtonClass} disabled:opacity-40 disabled:cursor-not-allowed ${
                  speedOpen || speedActive ? activeToggleClass : ""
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
                style={{
                  cursor:
                    speedLocked || !soundReady ? "not-allowed" : "pointer",
                }}
              >
                <span
                  className={`relative ${ICON_POP_CLASS} ${speedOpen ? "scale-[1.08]" : ""}`}
                >
                  <PlaybackSpeed
                    size={18}
                    weight={speedActive ? "Bold" : "Outline"}
                  />
                  {sound.own && (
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
              {/* one cell for both, as wide as the device button with the volume: the buttons
                  around stay where they are when the sound moves to another device */}
              <div className="grid items-center justify-items-end">
                <AnimatePresence initial={false}>
                  {remoteOutput ? (
                    <motion.div
                      key="remote"
                      className="col-start-1 row-start-1 flex w-[126px] justify-end"
                      {...OUTPUT_FADE}
                    >
                      <button
                        ref={outputPillRef}
                        type="button"
                        aria-label={remoteOutput.text}
                        title={remoteOutput.text}
                        aria-expanded={outputOpen}
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={() => toggleOutput(outputPillRef.current)}
                        className="flex h-[30px] max-w-full cursor-pointer items-center rounded-full border-none bg-black/[0.06] px-[11px] text-[13px] font-[500] text-accent-brand-text transition-colors duration-150 hover:bg-black/[0.1] dark:bg-white/[0.1] dark:hover:bg-white/[0.15]"
                      >
                        <OutputLabel
                          kind={remoteOutput.kind}
                          text={remoteOutput.name}
                          size={16}
                        />
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="here"
                      className="col-start-1 row-start-1 flex items-center gap-[4px]"
                      {...OUTPUT_FADE}
                    >
                      <AnimatePresence initial={false}>
                        {outputNear && (
                          <motion.button
                            ref={outputToggleRef}
                            type="button"
                            initial={{ opacity: 0, scale: 0.6, width: 0 }}
                            animate={{ opacity: 1, scale: 1, width: 30 }}
                            exit={{ opacity: 0, scale: 0.6, width: 0 }}
                            transition={OUTPUT_SPRING}
                            aria-label={t("player.output.title")}
                            title={t("player.output.title")}
                            className={`${iconButtonClass} ${outputOpen ? activeToggleClass : ""}`}
                            onPointerDown={(e) => e.stopPropagation()}
                            onClick={() =>
                              toggleOutput(outputToggleRef.current)
                            }
                          >
                            <DeviceIcon size={18} />
                          </motion.button>
                        )}
                      </AnimatePresence>
                      <HorizontalVolumeControl
                        compact={outputNear}
                        volumeLevel={volumeLevel}
                        isLight={isLight}
                        iconButtonClass={iconButtonClass}
                        onInteract={() => {
                          setSpeedOpen(false);
                          setEqOpen(false);
                        }}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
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

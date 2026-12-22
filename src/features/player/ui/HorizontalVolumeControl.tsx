import { useCallback, useRef, useState } from "react";
import { motion } from "framer-motion";
import { VolumeCross, VolumeSmall, VolumeLoud } from "@solar-icons/react";

import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { useTranslation } from "@/languages";
import { toVolumeGain } from "@/shared/playback/engine/volume";

const VOLUME_WHEEL_STEP = 0.04;
const VOLUME_KEY_STEP = 0.05;
const DEFAULT_VOLUME_RESTORE = 0.7;

const clampVolumeLevel = (level: number) => Math.min(1, Math.max(0, level));

export function HorizontalVolumeControl({
  volumeLevel,
  isLight,
  iconButtonClass,
  onInteract,
  compact = false,
  disabled = false,
}: {
  volumeLevel: number;
  isLight: boolean;
  iconButtonClass: string;
  onInteract: () => void;
  compact?: boolean;
  disabled?: boolean;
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
      inert={disabled}
      className={`flex items-center gap-[4px] transition-opacity duration-200 ${disabled ? "opacity-30" : ""}`}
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
        className={`relative flex h-[20px] items-center cursor-pointer touch-none outline-none transition-[width] duration-200 ease-out ${compact ? "w-[60px]" : "w-[80px]"}`}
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

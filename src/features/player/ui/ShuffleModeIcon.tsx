import { Shuffle } from "@solar-icons/react";
import { SparklesFill } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ShuffleMode } from "../store/playerStore";

export interface ShuffleModeIconProps {
  mode: ShuffleMode;
  size?: number;
}

export function ShuffleModeIcon({ mode, size = 18 }: ShuffleModeIconProps) {
  const badgeSize = Math.max(9, Math.round(size * 0.5));

  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: size, height: size }}
    >
      <Shuffle size={size} weight="Outline" />
      {mode === "smart" && (
        <SparklesFill
          size={badgeSize}
          aria-hidden
          className="pointer-events-none absolute -top-[3px] -right-[4px]"
        />
      )}
    </span>
  );
}

export interface SmartShuffleBadgeProps {
  size?: number;
  className?: string;
}

export function SmartShuffleBadge({
  size = 13,
  className,
}: SmartShuffleBadgeProps) {
  const { t } = useTranslation();
  const label = t("player.smart_shuffle_track");

  return (
    <span
      title={label}
      aria-label={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center text-accent-brand-text",
        className,
      )}
    >
      <SparklesFill size={size} aria-hidden />
    </span>
  );
}

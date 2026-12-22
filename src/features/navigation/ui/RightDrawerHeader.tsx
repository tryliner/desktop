import type { ReactNode } from "react";
import { PlaylistLine } from "@mingcute/react";
import { Repeat, RepeatOne, Shuffle, TrashBin2 } from "@solar-icons/react";
import { useTranslation } from "@/languages";
import { Tooltip } from "@/shared/ui";
import { cn } from "@/shared/lib";
import type { RepeatMode } from "@/features/player";

export interface RightDrawerHeaderProps {
  trackCount: number;
  shuffle: boolean;
  repeat: RepeatMode;
  canClear: boolean;
  onShuffleToggle: () => void;
  onRepeatCycle: () => void;
  onSave?: () => void;
  onClear: () => void;
}

interface QueueActionProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}

function QueueAction({
  label,
  active = false,
  disabled = false,
  onClick,
  children,
}: QueueActionProps) {
  return (
    <Tooltip content={label} side="bottom" sideOffset={8} disabled={disabled}>
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        aria-label={label}
        aria-pressed={active}
        className={cn(
          "inline-flex h-[32px] w-[36px] items-center justify-center rounded-[7px] border-0 cursor-pointer transition-[background-color,color,transform] duration-150 active:scale-[0.94] disabled:cursor-default disabled:opacity-35 disabled:active:scale-100",
          // theme fills, not white ones: those vanish on the light theme
          active
            ? "bg-fill-hover text-accent-brand-text"
            : "bg-transparent text-text-secondary hover:bg-fill hover:text-text-primary disabled:hover:bg-transparent",
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
}

export function RightDrawerHeader({
  trackCount,
  shuffle,
  repeat,
  canClear,
  onShuffleToggle,
  onRepeatCycle,
  onSave,
  onClear,
}: RightDrawerHeaderProps) {
  const { t } = useTranslation();
  const RepeatIcon = repeat === "one" ? RepeatOne : Repeat;

  return (
    <div className="relative shrink-0 z-20 flex items-center gap-[10px] px-[12px] pt-[12px] pb-[8px] select-none">
      <div className="flex min-w-0 flex-1 flex-col">
        <h2 className="m-0 truncate text-[16px] font-[600] leading-tight tracking-tight text-text-primary">
          {t("player.queue")}
        </h2>
        <span className="truncate text-caption leading-tight text-text-tertiary">
          {t("common.tracks", { count: trackCount })}
        </span>
      </div>

      <div className="flex h-[40px] shrink-0 items-center gap-[2px]">
        {onSave && (
          <QueueAction
            label={t("queue_playlist.title")}
            disabled={!trackCount}
            onClick={onSave}
          >
            <PlaylistLine size={18} />
          </QueueAction>
        )}
        <QueueAction
          label={shuffle ? t("player.shuffle_on") : t("player.shuffle_off")}
          active={shuffle}
          onClick={onShuffleToggle}
        >
          <Shuffle size={18} weight="Outline" />
        </QueueAction>
        <QueueAction
          label={t(`player.repeat_${repeat}`)}
          active={repeat !== "off"}
          onClick={onRepeatCycle}
        >
          <RepeatIcon size={18} weight="Outline" />
        </QueueAction>
        <QueueAction
          label={t("player.clear_queue")}
          disabled={!canClear}
          onClick={onClear}
        >
          <TrashBin2 size={18} weight="Outline" />
        </QueueAction>
      </div>
    </div>
  );
}

export default RightDrawerHeader;

import { useState, type ComponentType, type ReactNode } from "react";
import {
  Album2Line,
  CalendarLine,
  HeadphoneLine,
  MicLine,
  Music2Line,
  PlaylistLine,
  QuoteLeftLine,
  Refresh2Line,
  RepeatLine,
  TimeLine,
  UserHeartLine,
} from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ProfilePlaceholderType } from "../../model/types";
import { ModuleCard } from "./ModuleCard";

/** the card title of each api module type, as its full card shows it */
export const MODULE_TITLE_KEY: Record<ProfilePlaceholderType, string> = {
  top_tracks: "profile.top_tracks",
  top_artists: "profile.top_artists",
  on_repeat: "profile.on_repeat_week",
  recent_tracks: "profile.recent",
  pinned_playlists: "profile.pinned_title",
  taste_match: "profile.taste_match",
  monthly_recap: "profile.recap_title",
  shelf: "profile.shelf_title",
  lyric_quote: "profile.lyric_title",
};

type IconComponent = ComponentType<{ size?: number; className?: string }>;

/** what an empty card of each type says: its art, a line, and how the owner fills it */
const EMPTY: Record<
  ProfilePlaceholderType,
  { icon: IconComponent; key: string }
> = {
  top_tracks: { icon: Music2Line, key: "top_tracks" },
  top_artists: { icon: MicLine, key: "top_artists" },
  on_repeat: { icon: RepeatLine, key: "on_repeat" },
  recent_tracks: { icon: TimeLine, key: "recent_tracks" },
  pinned_playlists: { icon: PlaylistLine, key: "pinned_playlists" },
  taste_match: { icon: UserHeartLine, key: "taste_match" },
  monthly_recap: { icon: CalendarLine, key: "monthly_recap" },
  shelf: { icon: Album2Line, key: "shelf" },
  lyric_quote: { icon: QuoteLeftLine, key: "lyric_quote" },
};

interface PlaceholderModuleProps {
  type: ProfilePlaceholderType;
  state: "empty" | "unavailable";
  /** reads the card again; offered when it could not be read */
  onRetry?: () => Promise<void> | void;
  /** opens what fills this card (the lyric picker, the playlists picker) */
  onConfigure?: () => void;
}

// a press on a button inside a card would otherwise start dragging the card in the editor
const stopDrag = (event: React.PointerEvent) => event.stopPropagation();

/**
 * A module the owner placed that has nothing to show: an empty state with the module's own art,
 * what will appear here and, where the owner fills it by hand, the button that does; or, when its
 * data could not be read, the reason and a retry. Visitors never get these cards.
 */
export function PlaceholderModule({
  type,
  state,
  onRetry,
  onConfigure,
}: PlaceholderModuleProps) {
  const { t } = useTranslation();
  const [retrying, setRetrying] = useState(false);
  const unavailable = state === "unavailable";
  const { icon: Icon, key } = EMPTY[type];

  let action: ReactNode = null;
  if (unavailable && onRetry) {
    action = (
      <EmptyButton
        disabled={retrying}
        onClick={async () => {
          setRetrying(true);
          try {
            await onRetry();
          } finally {
            setRetrying(false);
          }
        }}
      >
        <Refresh2Line
          size={14}
          className={cn("shrink-0", retrying && "animate-spin")}
        />
        {t("profile.retry")}
      </EmptyButton>
    );
  } else if (!unavailable && onConfigure) {
    action = (
      <EmptyButton primary onClick={onConfigure}>
        {t(`profile.empty.${key}_action`)}
      </EmptyButton>
    );
  }

  return (
    <ModuleCard title={t(MODULE_TITLE_KEY[type])}>
      <div className="flex min-w-0 items-center gap-3 py-1">
        <span
          aria-hidden
          className={cn(
            "flex size-12 shrink-0 items-center justify-center rounded-item",
            unavailable
              ? "bg-fill text-text-tertiary"
              : "bg-fill-hover text-text-secondary",
          )}
        >
          {unavailable ? <HeadphoneLine size={22} /> : <Icon size={22} />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
          <span className="text-label font-[600] text-text-primary">
            {unavailable
              ? t("profile.module_unavailable")
              : t(`profile.empty.${key}`)}
          </span>
          <span className="text-caption text-text-tertiary">
            {unavailable
              ? t("profile.module_unavailable_hint")
              : t(`profile.empty.${key}_hint`)}
          </span>
        </div>
        {action}
      </div>
    </ModuleCard>
  );
}

interface EmptyButtonProps {
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}

function EmptyButton({
  primary,
  disabled,
  onClick,
  children,
}: EmptyButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={stopDrag}
      onClick={onClick}
      className={cn(
        "flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-control border-0 px-3 text-body font-[500] transition-colors duration-150 active:scale-[0.97] disabled:cursor-default disabled:opacity-60",
        primary
          ? "bg-btn-primary-bg text-btn-primary-text hover:opacity-90"
          : "bg-fill-hover text-text-secondary hover:bg-fill-strong hover:text-text-primary",
      )}
    >
      {children}
    </button>
  );
}

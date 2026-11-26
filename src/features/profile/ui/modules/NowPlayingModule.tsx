import { useEffect, useState } from "react";
import { HeadphoneLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { ScrollableText } from "@/shared/ui";
import { useProfilePresence } from "../../hooks/useProfilePresence";
import type { ProfileCard } from "../../model/types";
import { ModuleCard, ModuleGlow, TrackCover } from "./ModuleCard";
import { useProfileOwner } from "./profileOwner";
import { formatClock } from "../../lib/formatClock";

/** the time now, again every second while `active`: a progress bar that moves on its own */
function useSecondTick(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

const NOBODY: ProfileCard = { displayName: "", username: "", avatarUrl: null };

/**
 * The now playing module: a card like the others, filled live. A visitor's card comes from the
 * realtime socket, which lets them watch only while the server shows this module to them (the same
 * rules as every module); the owner's own card reads the local player.
 */
export function NowPlayingModule() {
  const { t } = useTranslation();
  const owner = useProfileOwner();
  const { track, playing, online } = useProfilePresence(owner ?? NOBODY);
  const now = useSecondTick(Boolean(track) && playing);

  const elapsed = track && playing ? Math.max(0, now - track.at) : 0;
  const duration = track?.durationMs ?? null;
  const position = track
    ? Math.min(duration ?? Number.POSITIVE_INFINITY, track.positionMs + elapsed)
    : 0;
  const ratio =
    duration && duration > 0 ? Math.min(1, position / duration) : null;

  return (
    <ModuleCard
      data-testid="now-playing-module"
      title={t("profile.now_playing_title")}
      action={
        track ? (
          <span className="flex shrink-0 items-center gap-1.5 text-label font-[500] text-text-tertiary">
            <span
              aria-hidden
              className={cn(
                "size-[7px] rounded-full bg-[#34c759]",
                playing ? "animate-pulse" : "opacity-50",
              )}
            />
            {t(playing ? "now_playing.listening" : "now_playing.paused")}
          </span>
        ) : null
      }
      glow={
        track?.coverUrl ? (
          <ModuleGlow
            src={track.coverUrl}
            className="h-full opacity-40 dark:opacity-35"
          />
        ) : null
      }
    >
      {track ? (
        <div className="relative z-10 flex min-w-0 items-center gap-3">
          <TrackCover
            src={track.coverUrl}
            className={cn("size-16 rounded-item", !playing && "opacity-60")}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
            <ScrollableText
              text={track.title}
              className="text-title font-[600] text-text-primary"
            />
            <span className="truncate text-body font-[500] text-text-secondary">
              {track.artists}
            </span>
            {ratio !== null && duration ? (
              <div className="mt-2 flex items-center gap-2 text-caption font-[500] text-text-tertiary tabular-nums">
                <span className="w-9 shrink-0">{formatClock(position)}</span>
                <div className="h-1 min-w-0 flex-1 overflow-hidden rounded-full bg-fill-strong">
                  <div
                    className="h-full rounded-full bg-text-primary/80"
                    style={{ width: `${ratio * 100}%` }}
                  />
                </div>
                <span className="w-9 shrink-0 text-right">
                  {formatClock(duration)}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      ) : (
        <div className="relative z-10 flex min-w-0 items-center gap-3">
          <span className="flex size-16 shrink-0 items-center justify-center rounded-item bg-fill text-text-tertiary">
            <HeadphoneLine size={24} />
          </span>
          <span className="flex min-w-0 flex-col gap-0.5 leading-tight">
            <span className="text-title font-[600] text-text-secondary">
              {t(
                online
                  ? "profile.now_playing_idle"
                  : "profile.now_playing_offline",
              )}
            </span>
            <span className="text-body font-[500] text-text-tertiary">
              {t(
                online
                  ? "profile.now_playing_idle_hint"
                  : "profile.now_playing_offline_hint",
              )}
            </span>
          </span>
        </div>
      )}
    </ModuleCard>
  );
}

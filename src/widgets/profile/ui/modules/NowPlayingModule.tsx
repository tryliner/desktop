import { useEffect, useState } from "react";
import { HeadphoneLine } from "@mingcute/react";
import { playerEngine } from "@/shared/playback/engine/playerEngine";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { ScrollableText, Tooltip } from "@/shared/ui";
import {
  useProfilePresence,
  type PresenceTrack,
} from "../../hooks/useProfilePresence";
import type { ProfileCard } from "../../model/types";
import { ModuleCard, TrackCover } from "./ModuleCard";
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

/** what the card says with nothing playing: still asking, online and quiet, or offline */
function idleState(known: boolean, online: boolean) {
  if (!known) return "connecting";
  return online ? "idle" : "offline";
}

/**
 * Plays someone else's track here, from where they are now: only the local player, nothing is
 * followed afterwards (their next track, a pause or a seek stay theirs).
 */
async function listenAlong(track: PresenceTrack, playing: boolean) {
  const playable = track.playable;
  if (!playable) return;
  // where they are at the moment the seek happens, so the load time is counted too
  const theirPosition = () => {
    const moved = track.positionMs + (playing ? Date.now() - track.at : 0);
    return track.durationMs ? Math.min(track.durationMs, moved) : moved;
  };
  await playerEngine.playTrack(playable, [playable], null);
  playerEngine.seek(theirPosition());
}

/**
 * The now playing module: a card like the others, filled live. A visitor's card comes from the
 * realtime socket, which lets them watch only while the server shows this module to them (the same
 * rules as every module); the owner's own card reads the local player.
 */
export function NowPlayingModule({
  hideWhenIdle = false,
}: {
  hideWhenIdle?: boolean;
}) {
  const { t } = useTranslation();
  const owner = useProfileOwner();
  const { track, playing, online, known } = useProfilePresence(owner ?? NOBODY);
  const now = useSecondTick(Boolean(track) && playing);
  // nothing playing: the card is not shown at all; the marker hides its slot in the column too
  if (!track && hideWhenIdle) return <div data-module-empty hidden />;

  const elapsed = track && playing ? Math.max(0, now - track.at) : 0;
  const duration = track?.durationMs ?? null;
  const position = track
    ? Math.min(duration ?? Number.POSITIVE_INFINITY, track.positionMs + elapsed)
    : 0;
  const ratio =
    duration && duration > 0 ? Math.min(1, position / duration) : null;
  // someone else's card: a click plays their track here (listen along)
  const joinable = track?.playable ? track : null;
  const join = () => {
    if (joinable) void listenAlong(joinable, playing);
  };

  const card = (
    <ModuleCard
      data-testid="now-playing-module"
      // no header: the card is the track itself; the name stays for screen readers
      aria-label={t("profile.now_playing_title")}
      {...(joinable
        ? {
            role: "button",
            tabIndex: 0,
            onClick: join,
            onKeyDown: (event: React.KeyboardEvent) => {
              if (event.key !== "Enter" && event.key !== " ") return;
              event.preventDefault();
              join();
            },
          }
        : {})}
      className={cn(joinable && "cursor-pointer")}
    >
      {track ? (
        <div className="relative z-10 flex min-w-0 items-center gap-3">
          <TrackCover
            src={track.coverUrl}
            className={cn(
              "size-16 rounded-control transition-opacity duration-300 ease-out",
              !playing && "opacity-60",
            )}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
            <div className="flex min-w-0 items-baseline gap-2">
              <ScrollableText
                text={track.title}
                className="min-w-0 flex-1 text-title font-[600] text-text-primary"
              />
              {/* a quiet label in the corner instead of a header: what this card is, and whether it
                  plays. Both words share one grid cell and fade into each other; the cell is as wide
                  as the longer one, so the title never jumps */}
              <span className="grid shrink-0 justify-items-end text-caption font-[500] text-text-tertiary">
                {(
                  [
                    ["profile.now_playing_title", playing],
                    ["now_playing.paused", !playing],
                  ] as const
                ).map(([key, shown]) => (
                  <span
                    key={key}
                    aria-hidden={!shown}
                    className={cn(
                      "col-start-1 row-start-1 transition-opacity duration-300 ease-out",
                      shown ? "opacity-100" : "opacity-0",
                    )}
                  >
                    {t(key)}
                  </span>
                ))}
              </span>
            </div>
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
        // nothing to show: one quiet line, no art competing with the cards that have content
        <div className="relative z-10 flex min-w-0 items-center gap-2 text-text-tertiary">
          <HeadphoneLine
            size={16}
            className={cn("shrink-0", !known && "animate-pulse")}
          />
          <span className="truncate text-label font-[500]">
            {t(`profile.now_playing_${idleState(known, online)}`)}
          </span>
        </div>
      )}
    </ModuleCard>
  );

  if (!joinable) return card;
  return (
    <Tooltip
      content={t("profile.listen_along")}
      side="top"
      wrapperClassName="!flex w-full flex-col !items-stretch"
    >
      {card}
    </Tooltip>
  );
}

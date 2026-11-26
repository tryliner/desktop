import { useTranslation } from "@/languages";
import { formatListenedTime } from "../../lib/formatProfileStats";
import type { ProfileRange, ProfileTrack } from "../../model/types";
import { cn } from "@/shared/lib";
import {
  ModuleCard,
  ModuleGlow,
  RangedTitle,
  TrackCover,
  TrackText,
} from "./ModuleCard";
import {
  PRESSABLE_ROW,
  playTrackProps,
  useTrackContextMenu,
} from "./ProfileLinks";

interface TopTracksModuleProps {
  tracks: ProfileTrack[];
  listenedMs: number;
  range?: ProfileRange;
}

function TrackRow({
  track,
  rank,
  queue,
}: {
  track: ProfileTrack;
  rank: number;
  queue: ProfileTrack[];
}) {
  const play = playTrackProps(track, queue);
  const contextMenu = useTrackContextMenu(track);
  return (
    <li
      {...play}
      onContextMenu={contextMenu.onContextMenu}
      className={cn(
        "-mx-1.5 flex min-w-0 items-center gap-2.5 rounded-control p-1.5",
        play && PRESSABLE_ROW,
        contextMenu.open && "bg-fill",
      )}
    >
      <span
        className={cn(
          "w-3.5 shrink-0 text-center text-body font-[500] tabular-nums",
          rank === 1 ? "text-text-primary" : "text-text-tertiary",
        )}
      >
        {rank}
      </span>
      <TrackCover src={track.coverUrl} className="size-10" />
      <TrackText
        track={track}
        className="flex-1"
        titleClassName="text-title"
        artistClassName="text-body"
      />
      {contextMenu.menu}
    </li>
  );
}

export function TopTracksModule({
  tracks,
  listenedMs,
  range,
}: TopTracksModuleProps) {
  const { t } = useTranslation();
  const glow = tracks[0]?.coverUrl;

  return (
    <ModuleCard
      title={<RangedTitle title={t("profile.top_tracks")} range={range} />}
      action={
        <span className="shrink-0 text-xl font-[600] tracking-[-0.04em] text-text-primary/80">
          {formatListenedTime(listenedMs, t)}
        </span>
      }
      glow={
        glow ? (
          <ModuleGlow
            src={glow}
            className="h-[78%] opacity-40 dark:opacity-35"
          />
        ) : null
      }
    >
      <ol className="m-0 -mb-1.5 flex list-none flex-col gap-0.5 p-0">
        {tracks.slice(0, 5).map((track, index) => (
          <TrackRow key={index} track={track} rank={index + 1} queue={tracks} />
        ))}
      </ol>
    </ModuleCard>
  );
}

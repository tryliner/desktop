import { useTranslation } from "@/languages";
import { formatPlayedAgo } from "../../lib/formatProfileStats";
import type { ProfileRecentTrack } from "../../model/types";
import { cn } from "@/shared/lib";
import { ModuleCard, ModuleGlow, TrackCover, TrackText } from "./ModuleCard";
import { PRESSABLE_ROW, playTrackProps } from "./ProfileLinks";

function TrackRow({
  track,
  queue,
}: {
  track: ProfileRecentTrack;
  queue: ProfileRecentTrack[];
}) {
  const { t } = useTranslation();
  const play = playTrackProps(track, queue);

  return (
    <li
      {...play}
      className={cn(
        "-mx-1.5 flex min-w-0 items-center gap-2.5 rounded-control p-1.5",
        play && PRESSABLE_ROW,
      )}
    >
      <TrackCover src={track.coverUrl} className="size-10" />
      <TrackText
        track={track}
        className="flex-1"
        titleClassName="text-title"
        artistClassName="text-body"
      />
      <span className="shrink-0 text-body text-text-tertiary">
        {formatPlayedAgo(track.playedAt, t)}
      </span>
    </li>
  );
}

interface RecentModuleProps {
  tracks: ProfileRecentTrack[];
}

export function RecentModule({ tracks }: RecentModuleProps) {
  const { t } = useTranslation();
  const glow = tracks[0]?.coverUrl;

  return (
    <ModuleCard
      title={t("profile.recent")}
      glow={
        glow ? (
          <ModuleGlow
            src={glow}
            className="h-[78%] opacity-45 dark:opacity-40"
          />
        ) : null
      }
    >
      <ol className="m-0 -mb-1.5 flex list-none flex-col gap-0.5 p-0">
        {tracks.slice(0, 5).map((track, index) => (
          <TrackRow key={index} track={track} queue={tracks} />
        ))}
      </ol>
    </ModuleCard>
  );
}

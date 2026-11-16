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
        "-mx-2 flex min-w-0 items-center gap-2.5 rounded-item px-2 py-1",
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
  onShowMore?: () => void;
}

export function RecentModule({ tracks, onShowMore }: RecentModuleProps) {
  const { t } = useTranslation();
  const glow = tracks[0]?.coverUrl;

  return (
    <ModuleCard
      title={t("profile.recent")}
      action={
        <button
          type="button"
          onClick={onShowMore}
          className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-title text-text-secondary transition-colors duration-150 hover:text-text-primary"
        >
          {t("profile.show_more")}
        </button>
      }
      glow={glow ? <ModuleGlow src={glow} className="opacity-35" /> : null}
    >
      <ol className="m-0 flex list-none flex-col p-0">
        {tracks.slice(0, 5).map((track, index) => (
          <TrackRow key={index} track={track} queue={tracks} />
        ))}
      </ol>
    </ModuleCard>
  );
}

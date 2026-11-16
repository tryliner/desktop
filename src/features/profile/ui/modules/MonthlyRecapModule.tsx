import type { ReactNode } from "react";
import { useTranslation } from "@/languages";
import { formatMonth } from "../../lib/formatProfileStats";
import type { ProfileArtist, ProfileTrack } from "../../model/types";
import { ModuleCard, ModuleGlow, TrackCover } from "./ModuleCard";

interface RecapRowProps {
  art: ReactNode;
  label: string;
  title: string;
  subtitle?: string;
}

function RecapRow({ art, label, title, subtitle }: RecapRowProps) {
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      {art}
      <div className="flex min-w-0 flex-col gap-0.5 leading-tight">
        <span className="truncate text-caption text-text-tertiary">
          {label}
        </span>
        <span className="truncate text-title font-[500] text-text-primary">
          {title}
          {subtitle ? (
            <span className="font-[400] text-text-secondary">
              {` · ${subtitle}`}
            </span>
          ) : null}
        </span>
      </div>
    </div>
  );
}

interface MonthlyRecapModuleProps {
  month: string;
  minutes: number;
  track: ProfileTrack;
  trackPlays: number;
  artist?: ProfileArtist;
  artistPlays?: number;
}

export function MonthlyRecapModule({
  month,
  minutes,
  track,
  trackPlays,
  artist,
  artistPlays,
}: MonthlyRecapModuleProps) {
  const { t, locale } = useTranslation();

  return (
    <ModuleCard
      title={t("profile.recap_title")}
      action={
        <span className="shrink-0 text-xl font-[600] tracking-[-0.04em] text-text-primary/80">
          {formatMonth(month, locale)}
        </span>
      }
      glow={<ModuleGlow src={track.coverUrl} className="opacity-35" />}
    >
      <div className="flex min-w-0 gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2.5">
          <RecapRow
            art={<TrackCover src={track.coverUrl} className="size-12" />}
            label={t("profile.recap_track", { count: trackPlays })}
            title={track.title}
            subtitle={track.artist}
          />
          {artist ? (
            <RecapRow
              art={
                <TrackCover
                  src={artist.imageUrl}
                  className="size-12 rounded-full"
                />
              }
              label={t("profile.recap_artist", { count: artistPlays ?? 0 })}
              title={artist.name}
            />
          ) : null}
        </div>
        <div className="flex w-24 shrink-0 flex-col justify-between rounded-item bg-fill px-2.5 py-2 leading-tight">
          <span className="truncate text-caption text-text-secondary">
            {t("profile.recap_minutes")}
          </span>
          <span className="truncate text-[28px] leading-none font-[700] tracking-[-0.04em] text-text-primary tabular-nums">
            {minutes}
          </span>
        </div>
      </div>
    </ModuleCard>
  );
}

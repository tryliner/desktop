import type { ProfileTrack } from "../../model/types";
import { ModuleCard, ModuleGlow, TrackCover, TrackText } from "./ModuleCard";
import QuotesFillIcon from "~icons/ph/quotes-fill";

interface LyricQuoteModuleProps {
  track: ProfileTrack;
  line: string;
}

export function LyricQuoteModule({ track, line }: LyricQuoteModuleProps) {
  return (
    <ModuleCard
      glow={<ModuleGlow src={track.coverUrl} className="opacity-35" />}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <QuotesFillIcon
          width={22}
          height={22}
          className="shrink-0 text-text-secondary"
        />
        <TrackCover src={track.coverUrl} />
        <TrackText title={track.title} artist={track.artist} />
      </div>
      <blockquote className="m-0 text-[22px] leading-[1.2] font-[600] tracking-[-0.02em] text-balance break-words text-text-primary/80 select-text">
        {line}
      </blockquote>
    </ModuleCard>
  );
}

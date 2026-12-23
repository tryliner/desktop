import { memo } from "react";
import { playerEngine } from "@/features/player";
import SongCardWithMenu from "@/features/player/ui/SongCardWithMenu";
import type { Track } from "@/shared/types";
import SectionHeading from "./SectionHeading";

export interface ListeningNowSectionProps {
  title: string;
  tracks: Track[];
  headingMarginTop?: string;
}

function formatDuration(durationMs: number | undefined): string | undefined {
  if (!durationMs) return undefined;
  const minutes = Math.floor(durationMs / 60000);
  const seconds = Math.floor((durationMs % 60000) / 1000);
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function ListeningNowSection({
  title,
  tracks,
  headingMarginTop,
}: ListeningNowSectionProps) {
  const colCount = Math.min(3, Math.max(1, Math.ceil(tracks.length / 3)));
  const gridColsClass =
    colCount === 1
      ? "grid-cols-1"
      : colCount === 2
        ? "grid-cols-2"
        : "grid-cols-3";

  return (
    <section className="flex flex-col">
      <SectionHeading title={title} marginTop={headingMarginTop} />

      <div
        className={`mx-[16px] mt-[12px] grid grid-flow-col ${gridColsClass} grid-rows-3 gap-x-[8px] pb-[8px]`}
      >
        {tracks.map((track) => (
          <SongCardWithMenu
            key={track.id}
            id={track.id}
            title={track.title}
            artists={track.artists}
            artistId={track.artistId}
            artistList={track.artistList}
            albumId={track.album?.id}
            albumTitle={track.album?.title}
            coverUrl={track.coverUrl}
            duration={formatDuration(track.durationMs)}
            durationMs={track.durationMs}
            explicit={track.explicit}
            onPlay={() => void playerEngine.startRadioStation(track)}
          />
        ))}
      </div>
    </section>
  );
}

export default memo(ListeningNowSection);

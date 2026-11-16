import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ProfileArtist } from "../../model/types";
import { ModuleCard, ModuleGlow } from "./ModuleCard";
import { PRESSABLE_ROW, useOpenArtistProps } from "./ProfileLinks";

function ArtistBubble({
  artist,
  size,
}: {
  artist: ProfileArtist;
  size: string;
}) {
  if (!artist.imageUrl) {
    return (
      <div
        aria-hidden
        className={cn("shrink-0 rounded-full bg-fill-strong", size)}
      />
    );
  }
  return (
    <img
      src={artist.imageUrl}
      alt=""
      draggable={false}
      className={cn("shrink-0 rounded-full object-cover select-none", size)}
    />
  );
}

/** Three bubbles on top, two below sitting in the gaps, fading to the right. */
function ArtistCluster({ artists }: { artists: ProfileArtist[] }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -top-2 -right-12 flex flex-col items-start [mask-image:linear-gradient(to_right,#000_15%,rgb(0_0_0/0.3))]"
    >
      <div className="flex gap-3">
        {artists.slice(0, 3).map((artist) => (
          <ArtistBubble key={artist.name} artist={artist} size="size-[84px]" />
        ))}
      </div>
      <div className="-mt-2.5 ml-11 flex gap-3">
        {artists.slice(3, 5).map((artist) => (
          <ArtistBubble key={artist.name} artist={artist} size="size-[92px]" />
        ))}
      </div>
    </div>
  );
}

function ArtistChip({ artist, rank }: { artist: ProfileArtist; rank: number }) {
  const open = useOpenArtistProps(artist);
  return (
    <li
      {...open}
      className={cn(
        "flex min-w-0 items-center gap-1.5 rounded-item bg-fill px-2 py-1",
        open && PRESSABLE_ROW,
      )}
    >
      <span className="shrink-0 text-heading text-text-primary tabular-nums">
        {rank}
      </span>
      <ArtistBubble artist={artist} size="size-7" />
      <span className="truncate text-label font-[500] text-text-primary">
        {artist.name}
      </span>
    </li>
  );
}

export function TopArtistsModule({ artists }: { artists: ProfileArtist[] }) {
  const { t } = useTranslation();
  const top = artists.slice(0, 5);

  return (
    <ModuleCard
      title={t("profile.top_artists")}
      glow={
        <ModuleGlow color="#24374a" className="top-14 bottom-auto opacity-50" />
      }
    >
      <ArtistCluster artists={top} />
      <ol className="relative m-0 flex max-w-[75%] list-none flex-wrap gap-1.5 p-0">
        {top.map((artist, index) => (
          <ArtistChip key={artist.name} artist={artist} rank={index + 1} />
        ))}
      </ol>
    </ModuleCard>
  );
}

import { useState } from "react";
import { sizedAvatarUrl, useArtistAvatar } from "@/features/artist";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ProfileArtist, ProfileRange } from "../../model/types";
import { FadeImage } from "./FadeImage";
import { ModuleCard, ModuleGlow, RangedTitle } from "./ModuleCard";
import { useOpenArtistProps } from "./ProfileLinks";

const BUBBLE_PIXELS = 192;

function useArtistImage(artist: ProfileArtist): {
  url?: string;
  pending: boolean;
} {
  const avatar = useArtistAvatar(artist.id);
  if (avatar) return { url: sizedAvatarUrl(avatar, BUBBLE_PIXELS), pending: false };
  if (avatar === null) return { url: artist.imageUrl, pending: false };
  return { url: undefined, pending: Boolean(artist.id) };
}

function ArtistBubble({
  artist,
  size,
  className,
}: {
  artist: ProfileArtist;
  size: string;
  className?: string;
}) {
  const { url, pending } = useArtistImage(artist);
  return (
    <FadeImage
      src={url}
      pending={pending}
      className={cn("shrink-0 rounded-full", size, className)}
    />
  );
}

const BUBBLE_MOTION = "transition-[opacity,filter] duration-200 ease-out";

function bubbleState(index: number, hovered: number | null): string {
  if (hovered === null) return "";
  return index === hovered ? "brightness-110" : "opacity-50 saturate-50";
}

function ArtistCluster({
  artists,
  hovered,
}: {
  artists: ProfileArtist[];
  hovered: number | null;
}) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -top-2 -right-12 flex flex-col items-start [mask-image:linear-gradient(to_right,#000_55%,rgb(0_0_0/0.55))] dark:[mask-image:linear-gradient(to_right,#000_15%,rgb(0_0_0/0.3))]"
    >
      <div className="flex gap-3">
        {artists.slice(0, 3).map((artist, index) => (
          <ArtistBubble
            key={artist.name}
            artist={artist}
            size="size-[84px]"
            className={cn(BUBBLE_MOTION, bubbleState(index, hovered))}
          />
        ))}
      </div>
      <div className="-mt-2.5 ml-11 flex gap-3">
        {artists.slice(3, 5).map((artist, index) => (
          <ArtistBubble
            key={artist.name}
            artist={artist}
            size="size-[92px]"
            className={cn(BUBBLE_MOTION, bubbleState(index + 3, hovered))}
          />
        ))}
      </div>
    </div>
  );
}

function ArtistChip({
  artist,
  rank,
  onHover,
}: {
  artist: ProfileArtist;
  rank: number;
  onHover: (hovering: boolean) => void;
}) {
  const open = useOpenArtistProps(artist);
  return (
    <li
      {...open}
      onPointerEnter={open ? () => onHover(true) : undefined}
      onPointerLeave={open ? () => onHover(false) : undefined}
      className={cn(
        "relative z-10 flex min-w-0 items-center gap-1.5 rounded-item bg-[rgb(240_240_243/0.9)] backdrop-blur-md px-2 py-1 dark:bg-fill",
        open &&
          "cursor-pointer transition-[background-color,transform] duration-150 ease-out hover:bg-[#e4e4e9] dark:hover:bg-fill-strong active:scale-[0.97]",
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

export function TopArtistsModule({
  artists,
  range,
}: {
  artists: ProfileArtist[];
  range?: ProfileRange;
}) {
  const { t } = useTranslation();
  const top = artists.slice(0, 5);
  const [hovered, setHovered] = useState<number | null>(null);

  return (
    <ModuleCard
      title={<RangedTitle title={t("profile.top_artists")} range={range} />}
      glow={<ModuleGlow color="#24374a" className="opacity-60" />}
    >
      <ArtistCluster artists={top} hovered={hovered} />
      <ol className="relative z-10 m-0 flex max-w-[75%] list-none flex-wrap gap-1.5 p-0">
        {top.map((artist, index) => (
          <ArtistChip
            key={artist.name}
            artist={artist}
            rank={index + 1}
            onHover={(hovering) =>
              setHovered((current) =>
                hovering ? index : current === index ? null : current,
              )
            }
          />
        ))}
      </ol>
    </ModuleCard>
  );
}

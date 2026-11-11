import type { CSSProperties } from "react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { ModuleSize, ProfileArtist } from "../../model/types";

interface BubbleBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const WIDE_BUBBLES: BubbleBox[] = [
  { left: 207.6, top: -9, width: 90.4, height: 91 },
  { left: 309, top: -9, width: 90.4, height: 91 },
  { left: 410.3, top: -9, width: 90.4, height: 91 },
  { left: 256.3, top: 78, width: 98.3, height: 99 },
  { left: 365.6, top: 78, width: 98.3, height: 99 },
];

const NARROW_BUBBLES: BubbleBox[] = [
  { left: -17, top: -9, width: 91, height: 91 },
  { left: 78, top: -9, width: 91, height: 91 },
  { left: 173, top: -9, width: 91, height: 91 },
  { left: 87, top: 90, width: 69, height: 69 },
  { left: 162, top: 90, width: 69, height: 69 },
];

const WIDE_MASK =
  "linear-gradient(179.49deg,rgb(0 0 0/0) -79px,rgb(0 0 0/0.17) -38.4px,rgb(0 0 0/0.33) 2.3px,rgb(0 0 0/0.5) 42.9px,rgb(0 0 0/0.67) 83.5px,rgb(0 0 0/0.83) 124.1px,rgb(0 0 0/1) 164.8px)";

const NARROW_MASK =
  "linear-gradient(26.78deg,rgb(0 0 0/0) 24.5px,rgb(0 0 0/0.17) 81.8px,rgb(0 0 0/0.33) 139.1px,rgb(0 0 0/0.5) 196.4px,rgb(0 0 0/0.67) 253.7px,rgb(0 0 0/0.83) 311px,rgb(0 0 0/1) 368.3px)";

const CLUSTER_HEIGHT = 193;
const HERO_SCALE = 1.55;

function ArtistPhoto({
  artist,
  className,
  style,
}: {
  artist: ProfileArtist;
  className?: string;
  style?: CSSProperties;
}) {
  if (!artist.imageUrl) {
    return (
      <div
        aria-hidden
        className={cn("shrink-0 rounded-full bg-white/10", className)}
        style={style}
      />
    );
  }

  return (
    <img
      src={artist.imageUrl}
      alt=""
      draggable={false}
      className={cn(
        "shrink-0 rounded-full object-cover select-none",
        className,
      )}
      style={style}
    />
  );
}

function PhotoCluster({
  artists,
  wide,
  scale,
}: {
  artists: ProfileArtist[];
  wide: boolean;
  scale: number;
}) {
  const boxes = wide ? WIDE_BUBBLES : NARROW_BUBBLES;
  const mask = wide ? WIDE_MASK : NARROW_MASK;

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute top-0"
      style={{
        height: CLUSTER_HEIGHT,
        width: wide ? 450 : 221,
        ...(wide ? { right: 0 } : { left: 0 }),
        transform: scale === 1 ? undefined : `scale(${scale})`,
        transformOrigin: "100% 0",
        maskImage: mask,
        WebkitMaskImage: mask,
      }}
    >
      {artists.slice(0, boxes.length).map((artist, index) => (
        <ArtistPhoto
          key={`${artist.name}-${index}`}
          artist={artist}
          className="absolute"
          style={boxes[index]}
        />
      ))}
    </div>
  );
}

function ArtistChip({
  artist,
  rank,
  className,
}: {
  artist: ProfileArtist;
  rank: number;
  className?: string;
}) {
  return (
    <li
      className={cn(
        "flex h-[37px] max-w-full items-center gap-[7px] overflow-hidden rounded-[29px] bg-[#7b7b7b]/10 px-2 backdrop-blur-[7.75px]",
        className,
      )}
    >
      <div className="flex shrink-0 items-center gap-[5px]">
        <span className="min-w-[10px] text-[17px] leading-[16.6px] font-normal tracking-[-0.85px] text-white">
          {rank}
        </span>
        <ArtistPhoto artist={artist} className="size-[26px]" />
      </div>
      <span className="-my-[3px] min-w-0 truncate py-[3px] text-[15px] leading-[14.65px] font-medium tracking-[-0.15px] text-white">
        {artist.name}
      </span>
    </li>
  );
}

export function TopArtistsModule({
  artists,
  size,
}: {
  artists: ProfileArtist[];
  size: ModuleSize;
}) {
  const { t } = useTranslation();
  const wide = size.w === 2;
  const tall = size.h === 2;
  const hero = wide && tall;
  const list = artists.slice(0, hero ? 10 : tall ? 6 : 5);
  const rows = Math.ceil(list.length / 2);

  return (
    <section className="relative isolate h-full w-full overflow-hidden rounded-[7px] bg-[#777777]/5">
      <div
        aria-hidden
        className="pointer-events-none absolute -left-[10px] bg-[#24374a] opacity-50 blur-[50px]"
        style={{
          top: 70,
          height: tall ? 300 : 124,
          width: hero ? 470 : 298,
        }}
      />
      <PhotoCluster artists={list} wide={wide} scale={hero ? HERO_SCALE : 1} />
      <h3
        className={cn(
          "absolute left-[11px] m-0 -my-[3px] py-[3px] text-[20px] leading-[19.53px] font-semibold tracking-[-1px] text-white/80",
          wide ? "w-[247px] truncate" : "line-clamp-2 w-[139px]",
        )}
        style={{ top: wide && !tall ? 14 : 13 }}
      >
        {t("profile.top_artists")}
      </h3>
      {!wide && !tall ? (
        <ol className="absolute bottom-[15px] left-[11px] m-0 w-[196px] list-none p-0 text-[20px] leading-[19.53px] font-medium text-white">
          {list.map((artist, index) => (
            <li
              key={`${artist.name}-${index}`}
              className="-mb-[3px] truncate pb-[3px]"
            >
              {index + 1}.{artist.name}
            </li>
          ))}
        </ol>
      ) : null}
      {!wide && tall ? (
        <ol
          className={cn(
            "absolute right-[12px] bottom-[14px] left-[11px] m-0 flex list-none flex-col p-0",
            list.length >= 5
              ? "top-[176px] justify-between"
              : "justify-end gap-[6.5px]",
          )}
        >
          {list.map((artist, index) => (
            <ArtistChip
              key={`${artist.name}-${index}`}
              artist={artist}
              rank={index + 1}
              className="self-start"
            />
          ))}
        </ol>
      ) : null}
      {wide && !tall ? (
        <ol className="absolute top-[60px] left-[11px] m-0 flex w-[300px] list-none flex-wrap gap-x-[5px] gap-y-[14px] p-0">
          {list.map((artist, index) => (
            <ArtistChip
              key={`${artist.name}-${index}`}
              artist={artist}
              rank={index + 1}
            />
          ))}
        </ol>
      ) : null}
      {hero ? (
        <ol
          className="absolute right-[11px] bottom-[14px] left-[11px] m-0 grid list-none grid-flow-col gap-x-[8px] gap-y-[6.5px] p-0"
          style={{
            gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
            gridTemplateRows: `repeat(${rows}, 37px)`,
          }}
        >
          {list.map((artist, index) => (
            <ArtistChip
              key={`${artist.name}-${index}`}
              artist={artist}
              rank={index + 1}
              className="w-full max-w-none"
            />
          ))}
        </ol>
      ) : null}
    </section>
  );
}

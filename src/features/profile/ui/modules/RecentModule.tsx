import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { formatPlayedAgo } from "../../lib/formatProfileStats";
import type { ModuleSize, ProfileRecentTrack } from "../../model/types";
import { SliceShiftGlow } from "./SliceShiftGlow";

const GLOW_PAD = 120;
const GLOW_LEVELS = [
  { blur: 42, at: 0 },
  { blur: 28, at: 0.25 },
  { blur: 13, at: 0.5 },
  { blur: 0, at: 0.75 },
];

const WEIGHT_TITLE = 460;
const WEIGHT_ARTIST = 380;
const WEIGHT_HEADING = 540;
const WEIGHT_META = 440;
const WEIGHT_HERO = 500;

interface GlowRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Box {
  width: number;
  height: number;
}

interface Layout {
  rows: number;
  gap: number;
  cover: Box;
  titleSize: number;
  artistSize: number;
  headerHeight: number;
  listTop: number;
  time: boolean;
  gradient: boolean;
  hero: "none" | "stack" | "side";
  heroCover: number;
  glow: GlowRect;
}

function layoutFor(size: ModuleSize): Layout {
  if (size.w === 1 && size.h === 1) {
    return {
      rows: 5,
      gap: 5,
      cover: { width: 29, height: 28 },
      titleSize: 12,
      artistSize: 10,
      headerHeight: 23,
      listTop: 12,
      time: false,
      gradient: false,
      hero: "none",
      heroCover: 0,
      glow: { left: -23, top: 121, width: 263, height: 142 },
    };
  }
  if (size.w === 2 && size.h === 1) {
    return {
      rows: 5,
      gap: 7,
      cover: { width: 29, height: 28 },
      titleSize: 12,
      artistSize: 10,
      headerHeight: 18,
      listTop: 9,
      time: true,
      gradient: true,
      hero: "none",
      heroCover: 0,
      glow: { left: 0, top: 112, width: 450, height: 224 },
    };
  }
  if (size.w === 1) {
    return {
      rows: 4,
      gap: 10,
      cover: { width: 29, height: 28 },
      titleSize: 12,
      artistSize: 10,
      headerHeight: 23,
      listTop: 12,
      time: false,
      gradient: false,
      hero: "stack",
      heroCover: 199,
      glow: { left: -23, top: 246, width: 263, height: 289 },
    };
  }
  return {
    rows: 4,
    gap: 12,
    cover: { width: 40, height: 40 },
    titleSize: 13,
    artistSize: 11,
    headerHeight: 18,
    listTop: 9,
    time: true,
    gradient: true,
    hero: "side",
    heroCover: 180,
    glow: { left: 0, top: 228, width: 450, height: 456 },
  };
}

function glowMask(index: number, height: number) {
  const first = index === 0;
  const last = index === GLOW_LEVELS.length - 1;
  const at = GLOW_PAD + GLOW_LEVELS[index].at * height;
  const span = 0.25 * height;
  const stops = [
    first ? "#000 0px" : `transparent ${at - span}px`,
    `#000 ${at}px`,
    last ? "#000 100%" : `transparent ${at + span}px`,
  ];
  return `linear-gradient(180deg, ${stops.join(", ")})`;
}

function Glow({ src, rect }: { src: string; rect: GlowRect }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-0 opacity-20"
      style={{
        left: rect.left - GLOW_PAD,
        top: rect.top - GLOW_PAD,
        width: rect.width + GLOW_PAD * 2,
        height: rect.height + GLOW_PAD * 2,
      }}
    >
      {GLOW_LEVELS.map((level, index) => {
        const mask = glowMask(index, rect.height);
        return (
          <div
            key={level.blur}
            className="absolute inset-0"
            style={{ maskImage: mask, WebkitMaskImage: mask }}
          >
            <div
              className="absolute"
              style={{
                inset: GLOW_PAD,
                filter: level.blur ? `blur(${level.blur}px)` : undefined,
              }}
            >
              <SliceShiftGlow
                src={src}
                className="inset-0 size-full rounded-[6px]"
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Cover({
  src,
  width,
  height,
  radius = 3,
}: {
  src: string;
  width: number;
  height: number;
  radius?: number;
}) {
  const box = { width, height, borderRadius: radius };

  if (!src) {
    return <div style={box} className="shrink-0 bg-white/10" />;
  }

  return (
    <img
      src={src}
      alt=""
      draggable={false}
      style={box}
      className="shrink-0 object-cover select-none"
    />
  );
}

function TrackText({
  track,
  titleSize,
  artistSize,
}: {
  track: ProfileRecentTrack;
  titleSize: number;
  artistSize: number;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-[2px] text-white">
      <span
        style={{
          fontWeight: WEIGHT_TITLE,
          fontSize: titleSize,
          lineHeight: `${titleSize}px`,
        }}
        className="relative top-[-1px] -my-[2px] truncate py-[2px]"
      >
        {track.title}
      </span>
      <span
        style={{
          fontWeight: WEIGHT_ARTIST,
          fontSize: artistSize,
          lineHeight: `${artistSize}px`,
        }}
        className="-my-[2px] truncate py-[2px]"
      >
        {track.artist}
      </span>
    </div>
  );
}

function PlayedAgo({ playedAt }: { playedAt: ProfileRecentTrack["playedAt"] }) {
  const { t } = useTranslation();

  return (
    <span
      style={{ fontWeight: WEIGHT_META }}
      className="text-[11px] leading-[11px] tracking-[-0.11px] whitespace-nowrap text-white/60 tabular-nums"
    >
      {formatPlayedAgo(playedAt, t)}
    </span>
  );
}

function TrackRow({
  track,
  layout,
}: {
  track: ProfileRecentTrack;
  layout: Layout;
}) {
  return (
    <li
      style={{ height: layout.cover.height }}
      className="m-0 flex min-w-0 items-center gap-[9px] p-0"
    >
      <Cover
        src={track.coverUrl}
        width={layout.cover.width}
        height={layout.cover.height}
      />
      <TrackText
        track={track}
        titleSize={layout.titleSize}
        artistSize={layout.artistSize}
      />
      {layout.time ? (
        <span className="mr-[7px] flex min-w-[59px] shrink-0 justify-end self-start pt-[11px]">
          <PlayedAgo playedAt={track.playedAt} />
        </span>
      ) : null}
    </li>
  );
}

function Hero({
  track,
  layout,
}: {
  track: ProfileRecentTrack;
  layout: Layout;
}) {
  const side = layout.hero === "side";

  return (
    <div
      className={cn(
        "relative z-10 mt-[12px] flex min-w-0",
        side ? "items-end gap-[14px]" : "flex-col gap-[9px]",
      )}
    >
      <Cover
        src={track.coverUrl}
        width={layout.heroCover}
        height={layout.heroCover}
        radius={6}
      />
      {side ? (
        <div className="flex min-w-0 flex-1 flex-col gap-[6px] text-white">
          <span
            style={{ fontWeight: WEIGHT_HERO }}
            className="-my-[2px] truncate py-[2px] text-[20px] leading-[22px] tracking-[-0.4px]"
          >
            {track.title}
          </span>
          <span
            style={{ fontWeight: WEIGHT_ARTIST }}
            className="-my-[2px] truncate py-[2px] text-[14px] leading-[14px]"
          >
            {track.artist}
          </span>
          <PlayedAgo playedAt={track.playedAt} />
        </div>
      ) : (
        <TrackText track={track} titleSize={14} artistSize={11} />
      )}
    </div>
  );
}

interface RecentModuleProps {
  tracks: ProfileRecentTrack[];
  size: ModuleSize;
  onShowMore?: () => void;
}

export function RecentModule({ tracks, size, onShowMore }: RecentModuleProps) {
  const { t } = useTranslation();
  const layout = layoutFor(size);
  const glow = tracks[0]?.coverUrl;
  const hero = layout.hero !== "none" ? tracks[0] : undefined;
  const listed = hero
    ? tracks.slice(1, 1 + layout.rows)
    : tracks.slice(0, layout.rows);

  return (
    <section className="relative isolate flex h-full w-full flex-col overflow-hidden rounded-[7px] bg-[rgba(119,119,119,0.05)] px-[11px] pt-[11px] pb-[15px]">
      {layout.gradient ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(180deg,rgba(119,119,119,0)_0%,#ee2227_100%)] opacity-20"
        />
      ) : null}
      {glow ? <Glow src={glow} rect={layout.glow} /> : null}
      <header
        style={{ height: layout.headerHeight }}
        className="relative z-10 flex shrink-0 items-center justify-between"
      >
        <h3
          style={{ fontWeight: WEIGHT_HEADING }}
          className="m-0 truncate text-[18px] leading-[17.57px] tracking-[-0.9px] text-white/90"
        >
          {t("profile.recent")}
        </h3>
        {layout.time ? (
          <button
            type="button"
            onClick={onShowMore}
            style={{ fontWeight: WEIGHT_META }}
            className="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-[14px] leading-[13.67px] tracking-[-0.14px] text-white/70 transition-colors duration-150 hover:text-white"
          >
            {t("profile.show_more")}
          </button>
        ) : null}
      </header>
      {hero ? <Hero track={hero} layout={layout} /> : null}
      <ol
        style={{
          marginTop: hero ? "auto" : layout.listTop,
          gap: layout.gap,
        }}
        className="relative z-10 m-0 flex list-none flex-col p-0"
      >
        {listed.map((track, index) => (
          <TrackRow key={index} track={track} layout={layout} />
        ))}
      </ol>
    </section>
  );
}

import type { CSSProperties } from "react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { formatListenedTime } from "../../lib/formatProfileStats";
import type { ModuleSize, ProfileTrack } from "../../model/types";
import { SliceShiftGlow } from "./SliceShiftGlow";

interface TopTracksModuleProps {
  tracks: ProfileTrack[];
  listenedMs: number;
  size: ModuleSize;
}

interface GlowBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

const GLOW_BOXES: Record<string, GlowBox> = {
  "1x1": { left: -126, top: 126, width: 488, height: 165 },
  "2x1": { left: -39, top: 139, width: 488, height: 165 },
  "1x2": { left: -126, top: 355, width: 488, height: 165 },
  "2x2": { left: -19, top: 355, width: 488, height: 165 },
};

const GLOW_PAD = 120;
const GLOW_LEVELS = [
  { blur: 46, at: 0 },
  { blur: 30, at: 0.25 },
  { blur: 14, at: 0.5 },
  { blur: 0, at: 0.75 },
];

const WEIGHT_HEADING = 540;
const WEIGHT_TITLE = 480;
const WEIGHT_ARTIST = 380;
const WEIGHT_RANK = 380;
const WEIGHT_HERO = 480;

const CHIP_WIDTH = 179;
const CHIP_HEIGHT = 44;

const CHIP_FILL = "bg-[rgba(123,123,123,0.1)]";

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

function Glow({ src, box }: { src: string; box: GlowBox }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-0 opacity-20"
      style={{
        left: box.left - GLOW_PAD,
        top: box.top - GLOW_PAD,
        width: box.width + GLOW_PAD * 2,
        height: box.height + GLOW_PAD * 2,
      }}
    >
      {GLOW_LEVELS.map((level, index) => {
        const mask = glowMask(index, box.height);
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
              <SliceShiftGlow src={src} className="inset-0 size-full" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Cover({
  src,
  className,
  style,
}: {
  src: string;
  className?: string;
  style?: CSSProperties;
}) {
  if (!src) {
    return (
      <div style={style} className={cn("shrink-0 bg-white/10", className)} />
    );
  }
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      style={style}
      className={cn("shrink-0 object-cover select-none", className)}
    />
  );
}

function Header({
  wide,
  label,
  time,
}: {
  wide: boolean;
  label: string;
  time: string;
}) {
  return (
    <header
      className={cn(
        "absolute top-[11px] flex h-[23px] items-center justify-between gap-2",
        wide ? "right-[13px] left-[12px]" : "right-[11px] left-[11px]",
      )}
    >
      <h3
        style={{ fontWeight: WEIGHT_HEADING }}
        className={cn(
          "m-0 truncate",
          wide
            ? "text-[20px] leading-[19.53px] tracking-[-1px] text-white/80"
            : "text-[18px] leading-[17.57px] tracking-[-0.9px] text-white/90",
        )}
      >
        {label}
      </h3>
      <span
        style={{ fontWeight: WEIGHT_HEADING }}
        className={cn(
          "shrink-0 text-right whitespace-nowrap",
          wide
            ? "text-[20px] leading-[19.53px] tracking-[-1px] text-white/80"
            : "text-[17px] leading-[16.6px] tracking-[-0.85px] text-white/90",
        )}
      >
        {time}
      </span>
    </header>
  );
}

function CompactRow({ track, rank }: { track: ProfileTrack; rank: number }) {
  return (
    <li className="m-0 flex h-[22px] items-center">
      <span
        style={{ fontWeight: WEIGHT_RANK }}
        className="w-[14px] shrink-0 text-[12px] leading-[11.72px] tracking-[-0.6px] text-white tabular-nums"
      >
        {rank}
      </span>
      <Cover src={track.coverUrl} className="h-[28px] w-[29px] rounded-[3px]" />
      <div className="ml-[9px] flex h-[24px] min-w-0 flex-1 flex-col gap-[2px]">
        <span
          style={{ fontWeight: WEIGHT_TITLE }}
          className="truncate text-[12px] leading-[12px] text-white"
        >
          {track.title}
        </span>
        <span
          style={{ fontWeight: WEIGHT_ARTIST }}
          className="truncate text-[10px] leading-[10px] text-white"
        >
          {track.artist}
        </span>
      </div>
    </li>
  );
}

function TallRow({
  track,
  rank,
  cover,
}: {
  track: ProfileTrack;
  rank: number;
  cover: number;
}) {
  const large = cover >= 40;
  const mid = cover >= 34;
  return (
    <li className="m-0 flex items-center" style={{ height: cover }}>
      <span
        style={{ fontWeight: WEIGHT_RANK }}
        className={cn(
          "w-[15px] shrink-0 tracking-[-0.6px] text-white tabular-nums",
          large ? "text-[14px] leading-[14px]" : "text-[12px] leading-[12px]",
        )}
      >
        {rank}
      </span>
      <Cover
        src={track.coverUrl}
        style={{ width: cover, height: cover }}
        className={large ? "rounded-[6px]" : "rounded-[4px]"}
      />
      <div
        className={cn(
          "ml-[9px] flex min-w-0 flex-1 flex-col",
          large ? "gap-[4px]" : "gap-[2px]",
        )}
      >
        <span
          style={{ fontWeight: WEIGHT_TITLE }}
          className={cn(
            "truncate text-white",
            large
              ? "text-[14px] leading-[14px] tracking-[-0.15px]"
              : mid
                ? "text-[13px] leading-[13px]"
                : "text-[12px] leading-[12px]",
          )}
        >
          {track.title}
        </span>
        <span
          style={{ fontWeight: WEIGHT_ARTIST }}
          className={cn(
            "truncate text-white",
            large ? "text-[11px] leading-[11px]" : "text-[10px] leading-[10px]",
          )}
        >
          {track.artist}
        </span>
      </div>
    </li>
  );
}

function Chip({
  track,
  rank,
  height,
  spanLast,
}: {
  track: ProfileTrack;
  rank: number;
  height: number;
  spanLast: boolean;
}) {
  const cover = Math.min(46, height - 18);
  return (
    <li
      style={{ height }}
      className={cn(
        "m-0 flex items-center gap-[7px] overflow-hidden rounded-[13px] px-2",
        spanLast && "[&:last-child:nth-child(odd)]:col-span-2",
        CHIP_FILL,
      )}
    >
      <div className="flex shrink-0 items-center gap-[5px]">
        <span
          style={{ fontWeight: WEIGHT_RANK }}
          className="min-w-[11px] text-[17px] leading-[16.6px] tracking-[-0.85px] text-white tabular-nums"
        >
          {rank}
        </span>
        <Cover
          src={track.coverUrl}
          style={{ width: cover, height: cover }}
          className="rounded-[6px]"
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-[3px]">
        <span
          style={{ fontWeight: WEIGHT_TITLE }}
          className="truncate text-[15px] leading-[14.65px] tracking-[-0.15px] text-white"
        >
          {track.title}
        </span>
        <span
          style={{ fontWeight: WEIGHT_ARTIST }}
          className="truncate text-[10px] leading-[9.76px] tracking-[-0.1px] text-white"
        >
          {track.artist}
        </span>
      </div>
    </li>
  );
}

function Hero({ track }: { track: ProfileTrack }) {
  return (
    <div
      className={cn(
        "flex max-h-[264px] min-h-0 flex-1 items-stretch gap-[14px] overflow-hidden rounded-[13px] p-3",
        CHIP_FILL,
      )}
    >
      <Cover
        src={track.coverUrl}
        className="aspect-square h-full w-auto rounded-[9px]"
      />
      <div className="flex min-w-0 flex-1 flex-col justify-between py-[2px]">
        <span
          style={{ fontWeight: WEIGHT_RANK }}
          className="text-[17px] leading-[16.6px] tracking-[-0.85px] text-white tabular-nums"
        >
          1
        </span>
        <div className="flex flex-col gap-[6px]">
          <span
            style={{ fontWeight: WEIGHT_HERO }}
            className="line-clamp-2 text-[20px] leading-[20px] tracking-[-0.3px] text-white"
          >
            {track.title}
          </span>
          <span
            style={{ fontWeight: WEIGHT_ARTIST }}
            className="truncate text-[12px] leading-[12px] tracking-[-0.1px] text-white"
          >
            {track.artist}
          </span>
        </div>
      </div>
    </div>
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function TopTracksModule({
  tracks,
  listenedMs,
  size,
}: TopTracksModuleProps) {
  const { t } = useTranslation();
  const wide = size.w === 2;
  const tall = size.h === 2;
  const glowSrc = tracks[0]?.coverUrl;
  const header = (
    <Header
      wide={wide}
      label={t("profile.top_tracks")}
      time={formatListenedTime(listenedMs, t)}
    />
  );

  let body = null;

  if (!wide && !tall) {
    body = (
      <ol className="absolute top-[49px] right-[11px] left-[12px] m-0 flex list-none flex-col gap-[11px] p-0">
        {tracks.slice(0, 5).map((track, index) => (
          <CompactRow key={index} track={track} rank={index + 1} />
        ))}
      </ol>
    );
  } else if (!wide) {
    const visible = tracks.slice(0, 10);
    const count = Math.max(1, visible.length);
    const available = 383;
    const cover = clamp(
      Math.floor((available + 8) / count) - 8,
      28,
      count <= 4 ? 60 : 52,
    );
    body = (
      <ol className="absolute top-[49px] right-[11px] bottom-[18px] left-[12px] m-0 flex list-none flex-col justify-between p-0">
        {visible.map((track, index) => (
          <TallRow key={index} track={track} rank={index + 1} cover={cover} />
        ))}
      </ol>
    );
  } else if (!tall) {
    const visible = tracks.slice(0, 6);
    const rows = Math.max(1, Math.ceil(visible.length / 2));
    const rowGap =
      rows > 1
        ? clamp(Math.floor((159 - rows * CHIP_HEIGHT) / (rows - 1)), 4, 8)
        : 4;
    body = (
      <ol
        style={{
          gridTemplateColumns: `repeat(2, ${CHIP_WIDTH}px)`,
          columnGap: 4,
          rowGap,
        }}
        className="absolute top-[48px] left-[12px] m-0 grid list-none p-0"
      >
        {visible.map((track, index) => (
          <Chip
            key={index}
            track={track}
            rank={index + 1}
            height={CHIP_HEIGHT}
            spanLast={false}
          />
        ))}
      </ol>
    );
  } else {
    const rest = tracks.slice(1, 10);
    const rows = Math.max(1, Math.ceil(rest.length / 2));
    const height = clamp(Math.floor((267 - 4 * (rows - 1)) / rows), 44, 56);
    body = (
      <div className="absolute inset-x-[12px] top-[48px] bottom-[11px] flex flex-col gap-1">
        {tracks[0] ? <Hero track={tracks[0]} /> : null}
        {rest.length > 0 ? (
          <ol className="m-0 grid list-none grid-cols-2 gap-1 p-0">
            {rest.map((track, index) => (
              <Chip
                key={index}
                track={track}
                rank={index + 2}
                height={height}
                spanLast
              />
            ))}
          </ol>
        ) : null}
      </div>
    );
  }

  return (
    <section className="relative isolate h-full w-full overflow-hidden rounded-[7px] bg-[rgba(119,119,119,0.05)]">
      {glowSrc ? (
        <Glow src={glowSrc} box={GLOW_BOXES[`${size.w}x${size.h}`]!} />
      ) : null}
      {header}
      {body}
    </section>
  );
}

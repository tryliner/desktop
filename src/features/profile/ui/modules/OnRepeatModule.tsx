import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { dayLabels } from "../../lib/formatProfileStats";
import type { ModuleSize, ProfileTrack } from "../../model/types";
import { SliceShiftGlow } from "./SliceShiftGlow";

const WEEK_DAYS = 7;

export interface PlayDay {
  date: string;
  plays: number;
}

interface WeekLayout {
  className: string;
  pillWidth: number;
  minHeight: number;
  maxHeight: number;
}

interface GlowBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface Layout {
  glow: GlowBox;
  cover: string;
  pill: string;
  eyebrow: string;
  title: string;
  artist: string;
  week: WeekLayout | null;
}

const PILL_SMALL =
  "h-[28px] w-[53px] text-[13px] leading-[12.69px] tracking-[-0.65px]";
const PILL_LARGE =
  "h-[30px] w-[57px] text-[16px] leading-[15.62px] tracking-[-0.8px]";

const LAYOUTS: Record<string, Layout> = {
  "1x1": {
    glow: { top: 101, left: -3, width: 229, height: 193 },
    cover: "top-[11px] left-[10px] size-[129px]",
    pill: cn("top-[11px] right-[11px]", PILL_LARGE),
    eyebrow: "top-[157px] right-[10px] left-[10px]",
    title: "top-[174px] right-[10px] left-[10px]",
    artist: "top-[195px] right-[10px] left-[10px]",
    week: null,
  },
  "2x1": {
    glow: { top: 60, left: 0, width: 450, height: 200 },
    cover: "top-[11px] left-[10px] size-[199px]",
    pill: cn("top-[11px] right-[11px]", PILL_SMALL),
    eyebrow: "top-[13px] right-[72px] left-[221px]",
    title: "top-[30px] right-[72px] left-[221px]",
    artist: "top-[51px] right-[72px] left-[221px]",
    week: {
      className: "right-[10px] bottom-[10px] left-[221px]",
      pillWidth: 28,
      minHeight: 22,
      maxHeight: 76,
    },
  },
  "1x2": {
    glow: { top: 170, left: -3, width: 229, height: 330 },
    cover: "top-[11px] left-[10px] size-[201px]",
    pill: cn(
      "top-[19px] right-[19px] bg-[rgb(0_0_0/0.28)] backdrop-blur-[10px]",
      PILL_LARGE,
    ),
    eyebrow: "top-[230px] right-[10px] left-[10px]",
    title: "top-[247px] right-[10px] left-[10px]",
    artist: "top-[268px] right-[10px] left-[10px]",
    week: {
      className: "right-[10px] bottom-[10px] left-[10px]",
      pillWidth: 25,
      minHeight: 24,
      maxHeight: 92,
    },
  },
  "2x2": {
    glow: { top: 90, left: 0, width: 450, height: 400 },
    cover: "top-[11px] left-[10px] size-[250px]",
    pill: cn("top-[11px] right-[11px]", PILL_LARGE),
    eyebrow: "top-[209px] right-[11px] left-[272px]",
    title: "top-[226px] right-[11px] left-[272px]",
    artist: "top-[247px] right-[11px] left-[272px]",
    week: {
      className: "right-[10px] bottom-[10px] left-[10px]",
      pillWidth: 54,
      minHeight: 28,
      maxHeight: 118,
    },
  },
};

const GLOW_PAD = 80;

const GLOW_BANDS = [
  {
    blur: 44,
    stops: [
      [0, 1],
      [0.36, 0],
    ],
  },
  {
    blur: 20,
    stops: [
      [0, 0],
      [0.36, 1],
      [0.71, 0],
    ],
  },
  {
    blur: 1,
    stops: [
      [0.36, 0],
      [0.71, 1],
    ],
  },
];

function bandMask(stops: number[][], height: number) {
  const first = stops[0];
  const last = stops[stops.length - 1];
  const parts = [
    `rgb(0 0 0 / ${first[1]}) 0px`,
    ...stops.map(
      ([at, alpha]) => `rgb(0 0 0 / ${alpha}) ${GLOW_PAD + at * height}px`,
    ),
    `rgb(0 0 0 / ${last[1]}) 100%`,
  ];
  return `linear-gradient(to bottom, ${parts.join(", ")})`;
}

function pillHeights(plays: number[], min: number, max: number) {
  const top = Math.max(...plays);
  const bottom = Math.min(...plays);
  if (top === bottom) {
    return plays.map(() => (top === 0 ? min : (min + max) / 2));
  }
  return plays.map(
    (count) => min + ((count - bottom) / (top - bottom)) * (max - min),
  );
}

function Cover({ src, className }: { src: string; className: string }) {
  const shared =
    "absolute rounded-[6px] shadow-[0_4px_40.2px_rgb(0_0_0/0.25)] select-none";
  if (!src) {
    return <div aria-hidden className={cn(shared, "bg-white/10", className)} />;
  }
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className={cn(shared, "object-cover", className)}
    />
  );
}

function Glow({ src, box }: { src: string; box: GlowBox }) {
  if (!src) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -z-10 isolate opacity-30 select-none"
      style={{
        top: box.top - GLOW_PAD,
        left: box.left - GLOW_PAD,
        width: box.width + GLOW_PAD * 2,
        height: box.height + GLOW_PAD * 2,
      }}
    >
      {GLOW_BANDS.map((band) => {
        const mask = bandMask(band.stops, box.height);
        return (
          <div
            key={band.blur}
            className="absolute inset-0 isolate"
            style={{ maskImage: mask, WebkitMaskImage: mask }}
          >
            <div
              className="absolute isolate"
              style={{
                inset: GLOW_PAD,
                filter: `blur(${band.blur}px)`,
              }}
            >
              <SliceShiftGlow src={src} className="inset-0 h-full w-full" />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function CountPill({
  playCount,
  className,
}: {
  playCount: number;
  className: string;
}) {
  return (
    <span
      className={cn(
        "absolute flex items-center justify-center rounded-[68px] bg-[rgb(183_183_183/0.09)] font-[700] text-white tabular-nums",
        className,
      )}
    >
      {playCount}x
    </span>
  );
}

function WeekPills({ days, layout }: { days: PlayDay[]; layout: WeekLayout }) {
  const { locale } = useTranslation();
  const week = days.slice(-WEEK_DAYS);
  const labels = dayLabels(
    week.map((day) => day.date),
    locale,
  );
  const plays = week.map((day) => day.plays);
  const heights = pillHeights(plays, layout.minHeight, layout.maxHeight);

  return (
    <ol
      className={cn(
        "absolute m-0 grid list-none grid-cols-7 items-end p-0",
        layout.className,
      )}
    >
      {plays.map((count, index) => (
        <li
          key={week[index].date}
          className="m-0 flex flex-col items-center gap-[2px]"
        >
          <span
            className="flex items-center justify-center rounded-[8px] bg-[rgb(183_183_183/0.2)] text-[13px] leading-[12.69px] font-[600] tracking-[-0.65px] text-white/80 tabular-nums"
            style={{ height: heights[index], width: layout.pillWidth }}
          >
            {count}
          </span>
          <span className="h-[12px] text-[12px] leading-[11.72px] font-[500] tracking-[-0.6px] whitespace-nowrap text-white/70 lowercase">
            {labels[index]}
          </span>
        </li>
      ))}
    </ol>
  );
}

interface OnRepeatModuleProps {
  track: ProfileTrack;
  playCount: number;
  days: PlayDay[];
  size: ModuleSize;
}

export function OnRepeatModule({
  track,
  playCount,
  days,
  size,
}: OnRepeatModuleProps) {
  const { t } = useTranslation();
  const layout = LAYOUTS[`${size.w}x${size.h}`] ?? LAYOUTS["1x1"];

  return (
    <section className="relative isolate h-full w-full overflow-hidden rounded-[14px] bg-[rgb(119_119_119/0.05)]">
      <Glow src={track.coverUrl} box={layout.glow} />
      <Cover src={track.coverUrl} className={layout.cover} />
      <CountPill playCount={playCount} className={layout.pill} />
      <span
        className={cn(
          "absolute truncate text-[12px] leading-[11.72px] font-[500] tracking-[-0.12px] text-white/70",
          layout.eyebrow,
        )}
      >
        {t("profile.on_repeat_week")}
      </span>
      <span
        className={cn(
          "absolute truncate text-[16px] leading-[15.62px] font-[600] tracking-[-0.16px] text-white",
          layout.title,
        )}
      >
        {track.title}
      </span>
      <span
        className={cn(
          "absolute truncate text-[14px] leading-[13.67px] font-[500] tracking-[-0.14px] text-white/70",
          layout.artist,
        )}
      >
        {track.artist}
      </span>
      {layout.week ? <WeekPills days={days} layout={layout.week} /> : null}
    </section>
  );
}

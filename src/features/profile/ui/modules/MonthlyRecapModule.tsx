import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { profileTrack } from "../../lib/adapters";
import type { MonthlyRecap } from "../../model/modules";
import type { ModuleSize } from "../../model/types";
import { SliceShiftGlow } from "./SliceShiftGlow";

const WEIGHT_MEDIUM = 470;
const WEIGHT_SEMIBOLD = 560;
const WEIGHT_BOLD = 650;
const WEIGHT_EXTRABOLD = 740;

const GLOW_PAD = 160;
const GLOW_BLURS = [0, 17, 33, 50];

const WAVE_WIDTH = 468;
const WAVE_HEIGHT = 53;
const WAVE_POINTS = [
  [0, 139.5],
  [121, 0],
  [77.5, 242],
  [246.5, 6.5],
  [246.5, 246],
  [363, 0],
  [378, 260],
  [460.5, 10],
]
  .map(([x, y]) => `${(x * WAVE_WIDTH) / 460.5},${(y * WAVE_HEIGHT) / 260}`)
  .join(" ");

interface Spec {
  x: number;
  y: number;
  size: number;
  width: number;
}

interface Art {
  x: number;
  y: number;
  size: number;
  radius: number;
}

interface TileSpec {
  x: number;
  y: number;
  width: number;
  height: number;
  labelSize: number;
  labelY: number;
  valueSize: number;
  valueY: number;
  valueMin: number;
  valueWeight: number;
  pad: number;
}

interface GlowSpec {
  left: number;
  top: number;
  width: number;
  height: number;
  opacity: number;
  from: { x: number; y: number };
  to: { x: number; y: number };
}

interface Layout {
  title: Spec;
  month: Spec;
  showMore: boolean;
  trackArt: Art;
  trackLabel: Spec;
  trackTitle: Spec;
  trackArtist: Spec;
  artistArt: Art;
  artistLabel: Spec;
  artistName: Spec;
  minutes: TileSpec;
  genre: TileSpec;
  glow: GlowSpec;
  wave: { x: number; y: number };
}

const NARROW_FADE = {
  from: { x: 0.2686, y: 0.6216 },
  to: { x: 0.6473, y: -0.0529 },
};
const WIDE_FADE = {
  from: { x: 0.5, y: 0.7117 },
  to: { x: 0.6473, y: -0.0529 },
};

function narrowTile(x: number, y: number, valueSize: number): TileSpec {
  return {
    x,
    y,
    width: 99,
    height: 45,
    labelSize: 10,
    labelY: 5,
    valueSize,
    valueY: valueSize === 20 ? 23 : 27,
    valueMin: 9,
    valueWeight: WEIGHT_BOLD,
    pad: 6,
  };
}

function wideTile(
  x: number,
  y: number,
  width: number,
  height: number,
  weight: number,
): TileSpec {
  return {
    x,
    y,
    width,
    height,
    labelSize: 15,
    labelY: 9,
    valueSize: 35,
    valueY: height - 38,
    valueMin: 16,
    valueWeight: weight,
    pad: 7,
  };
}

function layoutFor(size: ModuleSize): Layout {
  if (size.w === 1 && size.h === 1) {
    return {
      title: { x: 12, y: 11, size: 14, width: 197 },
      month: { x: 10, y: 29, size: 24, width: 201 },
      showMore: false,
      trackArt: { x: 10, y: 67, size: 40, radius: 6 },
      trackLabel: { x: 57, y: 66, size: 10, width: 154 },
      trackTitle: { x: 57, y: 80, size: 13, width: 154 },
      trackArtist: { x: 57, y: 95, size: 12, width: 154 },
      artistArt: { x: 11, y: 117, size: 40, radius: 20 },
      artistLabel: { x: 59, y: 122, size: 10, width: 152 },
      artistName: { x: 59, y: 136, size: 16, width: 152 },
      minutes: narrowTile(10, 168, 20),
      genre: narrowTile(112, 168, 14),
      glow: {
        left: -11,
        top: 83,
        width: 229,
        height: 185,
        opacity: 0.2,
        ...NARROW_FADE,
      },
      wave: { x: 0, y: 162 },
    };
  }
  if (size.w === 2 && size.h === 1) {
    return {
      title: { x: 12, y: 11, size: 16, width: 170 },
      month: { x: 10, y: 33, size: 35, width: 173 },
      showMore: true,
      trackArt: { x: 10, y: 98, size: 44, radius: 6 },
      trackLabel: { x: 62, y: 98, size: 9, width: 123 },
      trackTitle: { x: 62, y: 112, size: 14, width: 123 },
      trackArtist: { x: 62, y: 130, size: 13, width: 123 },
      artistArt: { x: 10, y: 162, size: 44, radius: 22 },
      artistLabel: { x: 62, y: 168, size: 9, width: 123 },
      artistName: { x: 62, y: 183, size: 16, width: 123 },
      minutes: wideTile(193, 33, 248, 85, WEIGHT_EXTRABOLD),
      genre: wideTile(193, 125, 248, 85, WEIGHT_BOLD),
      glow: {
        left: -63,
        top: 83,
        width: 370,
        height: 189,
        opacity: 0.3,
        ...WIDE_FADE,
      },
      wave: { x: -8, y: 172 },
    };
  }
  if (size.w === 1) {
    return {
      title: { x: 12, y: 11, size: 14, width: 197 },
      month: { x: 10, y: 29, size: 24, width: 201 },
      showMore: false,
      trackArt: { x: 10, y: 66, size: 201, radius: 8 },
      trackLabel: { x: 10, y: 276, size: 10, width: 201 },
      trackTitle: { x: 10, y: 290, size: 16, width: 201 },
      trackArtist: { x: 10, y: 310, size: 12, width: 201 },
      artistArt: { x: 11, y: 340, size: 40, radius: 20 },
      artistLabel: { x: 59, y: 345, size: 10, width: 152 },
      artistName: { x: 59, y: 359, size: 16, width: 152 },
      minutes: narrowTile(10, 397, 20),
      genre: narrowTile(112, 397, 14),
      glow: {
        left: -11,
        top: 250,
        width: 229,
        height: 260,
        opacity: 0.2,
        ...NARROW_FADE,
      },
      wave: { x: 0, y: 380 },
    };
  }
  return {
    title: { x: 12, y: 11, size: 16, width: 330 },
    month: { x: 10, y: 33, size: 35, width: 430 },
    showMore: true,
    trackArt: { x: 10, y: 76, size: 211, radius: 10 },
    trackLabel: { x: 10, y: 296, size: 10, width: 211 },
    trackTitle: { x: 10, y: 310, size: 16, width: 211 },
    trackArtist: { x: 10, y: 330, size: 13, width: 211 },
    artistArt: { x: 229, y: 76, size: 211, radius: 106 },
    artistLabel: { x: 229, y: 296, size: 10, width: 211 },
    artistName: { x: 229, y: 310, size: 16, width: 211 },
    minutes: wideTile(10, 359, 211, 80, WEIGHT_EXTRABOLD),
    genre: wideTile(229, 359, 211, 80, WEIGHT_BOLD),
    glow: {
      left: -63,
      top: 240,
      width: 576,
      height: 300,
      opacity: 0.3,
      ...WIDE_FADE,
    },
    wave: { x: -8, y: 401 },
  };
}

function monthName(month: string, locale: string): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return month;
  const name = new Intl.DateTimeFormat(locale, {
    month: "long",
    timeZone: "UTC",
  }).format(date);
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
}

interface LineProps {
  x: number;
  y: number;
  width: number;
  size: number;
  weight: number;
  alpha?: number;
  fit?: number;
  lift?: number;
  right?: boolean;
  children: ReactNode;
}

function Line({
  x,
  y,
  width,
  size,
  weight,
  alpha = 1,
  fit,
  lift = 0,
  right,
  children,
}: LineProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const pad = Math.ceil(size * 0.2);
  const style: CSSProperties = {
    left: x,
    top: y - pad - lift * size,
    width,
    paddingTop: pad,
    paddingBottom: pad,
    fontSize: fit === undefined ? size : undefined,
    fontWeight: weight,
    lineHeight: `${size * 0.9763}px`,
    letterSpacing: size === 12 && right ? "-0.01em" : "-0.05em",
    color: `rgb(255 255 255 / ${alpha})`,
    textAlign: right ? "right" : "left",
  };

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || fit === undefined) return;
    let alive = true;
    const apply = () => {
      if (!alive) return;
      el.style.fontSize = `${size}px`;
      el.style.width = "max-content";
      const natural = el.offsetWidth;
      el.style.width = `${width}px`;
      const ratio = Math.min(1, (width - 1) / natural);
      const next = Math.max(fit, Math.floor(size * ratio * 2) / 2);
      el.style.fontSize = `${next}px`;
    };
    apply();
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    void document.fonts?.ready.then(apply);
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, [fit, size, width, children]);

  return (
    <span
      ref={ref}
      style={style}
      className="absolute overflow-hidden text-ellipsis whitespace-nowrap select-none"
    >
      {children}
    </span>
  );
}

function ArtImage({
  src,
  spec,
  className,
}: {
  src: string;
  spec: Art;
  className?: string;
}) {
  const style: CSSProperties = {
    left: spec.x,
    top: spec.y,
    width: spec.size,
    height: spec.size,
    borderRadius: spec.radius,
  };

  if (!src) {
    return (
      <div
        style={style}
        className={cn("absolute z-10 bg-white/10", className)}
      />
    );
  }

  return (
    <img
      src={src}
      alt=""
      draggable={false}
      style={style}
      className={cn("absolute z-10 object-cover select-none", className)}
    />
  );
}

function Tile({
  spec,
  label,
  value,
}: {
  spec: TileSpec;
  label: string;
  value: string;
}) {
  return (
    <div
      style={{
        left: spec.x,
        top: spec.y,
        width: spec.width,
        height: spec.height,
      }}
      className="absolute z-10 overflow-hidden rounded-[7px] bg-white/[0.04]"
    >
      <Line
        x={spec.pad}
        y={spec.labelY}
        width={spec.width - spec.pad * 2}
        size={spec.labelSize}
        weight={WEIGHT_MEDIUM}
        alpha={0.7}
      >
        {label}
      </Line>
      <Line
        x={spec.pad}
        y={spec.valueY}
        width={spec.width - spec.pad * 2}
        size={spec.valueSize}
        weight={spec.valueWeight}
        fit={spec.valueMin}
        lift={0.13}
      >
        {value}
      </Line>
    </div>
  );
}

function glowMask(index: number, spec: GlowSpec) {
  const width = spec.width + GLOW_PAD * 2;
  const height = spec.height + GLOW_PAD * 2;
  const from = {
    x: GLOW_PAD + spec.from.x * spec.width,
    y: GLOW_PAD + spec.from.y * spec.height,
  };
  const to = {
    x: GLOW_PAD + spec.to.x * spec.width,
    y: GLOW_PAD + spec.to.y * spec.height,
  };
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const ux = (to.x - from.x) / length;
  const uy = (to.y - from.y) / length;
  const angle = (Math.atan2(ux, -uy) * 180) / Math.PI;
  const span = Math.abs(width * ux) + Math.abs(height * uy);
  const start =
    (from.x - width / 2) * ux + (from.y - height / 2) * uy + span / 2;
  const step = length / (GLOW_BLURS.length - 1);
  const at = start + index * step;
  const first = index === 0;
  const last = index === GLOW_BLURS.length - 1;
  const stops = [
    first ? "#000 0px" : `transparent ${at - step}px`,
    `#000 ${at}px`,
    last ? "#000 100%" : `transparent ${at + step}px`,
  ];
  return `linear-gradient(${angle}deg, ${stops.join(", ")})`;
}

function Glow({ src, spec }: { src: string; spec: GlowSpec }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-0"
      style={{
        left: spec.left - GLOW_PAD,
        top: spec.top - GLOW_PAD,
        width: spec.width + GLOW_PAD * 2,
        height: spec.height + GLOW_PAD * 2,
        opacity: spec.opacity,
      }}
    >
      {GLOW_BLURS.map((blur, index) => {
        const mask = glowMask(index, spec);
        return (
          <div
            key={blur}
            className="absolute inset-0"
            style={{ maskImage: mask, WebkitMaskImage: mask }}
          >
            <div
              className="absolute"
              style={{
                inset: GLOW_PAD,
                filter: blur ? `blur(${blur}px)` : undefined,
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

function Wave({ x, y }: { x: number; y: number }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WAVE_WIDTH} ${WAVE_HEIGHT}`}
      style={{ left: x, top: y, width: WAVE_WIDTH, height: WAVE_HEIGHT }}
      className="pointer-events-none absolute z-0 overflow-visible"
    >
      <polyline
        points={WAVE_POINTS}
        fill="none"
        stroke="white"
        strokeOpacity={0.02}
        strokeWidth={41}
      />
    </svg>
  );
}

interface MonthlyRecapModuleProps {
  recap: MonthlyRecap;
  size: ModuleSize;
  onShowMore?: () => void;
}

export function MonthlyRecapModule({
  recap,
  size,
  onShowMore,
}: MonthlyRecapModuleProps) {
  const { t, locale } = useTranslation();
  const layout = layoutFor(size);
  const track = profileTrack(recap.track.track);
  const artistCover = recap.artist.cover?.url ?? "";

  return (
    <section
      data-size={`${size.w}x${size.h}`}
      className="relative isolate h-full w-full overflow-hidden rounded-[7px] bg-[rgba(119,119,119,0.05)]"
    >
      <Wave x={layout.wave.x} y={layout.wave.y} />
      {track.coverUrl ? <Glow src={track.coverUrl} spec={layout.glow} /> : null}
      <div className="absolute inset-0 z-10">
        <Line {...layout.title} weight={WEIGHT_MEDIUM} alpha={0.7}>
          {t("profile.recap_title")}
        </Line>
        <Line {...layout.month} weight={WEIGHT_BOLD} alpha={0.9} fit={14}>
          {monthName(recap.month, locale)}
        </Line>
      </div>
      {layout.showMore && onShowMore ? (
        <button
          type="button"
          onClick={onShowMore}
          style={{ fontWeight: WEIGHT_MEDIUM }}
          className="absolute top-[11px] right-[9px] z-20 cursor-pointer border-0 bg-transparent p-0 text-[12px] leading-[11.72px] tracking-[-0.12px] whitespace-nowrap text-white/70 transition-colors duration-150 hover:text-white"
        >
          {t("profile.show_more")}
        </button>
      ) : null}
      <ArtImage src={track.coverUrl} spec={layout.trackArt} />
      <div className="absolute inset-0 z-10">
        <Line {...layout.trackLabel} weight={WEIGHT_MEDIUM} alpha={0.7}>
          {t("profile.recap_track", { count: recap.track.plays })}
        </Line>
        <Line {...layout.trackTitle} weight={WEIGHT_SEMIBOLD} lift={0.05}>
          {track.title}
        </Line>
        <Line
          {...layout.trackArtist}
          weight={WEIGHT_MEDIUM}
          alpha={0.7}
          lift={0.08}
        >
          {track.artist}
        </Line>
      </div>
      <ArtImage src={artistCover} spec={layout.artistArt} />
      <div className="absolute inset-0 z-10">
        <Line {...layout.artistLabel} weight={WEIGHT_MEDIUM} alpha={0.7}>
          {t("profile.recap_artist", { count: recap.artist.plays })}
        </Line>
        <Line {...layout.artistName} weight={WEIGHT_SEMIBOLD} lift={0.05}>
          {recap.artist.name}
        </Line>
      </div>
      <Tile
        spec={layout.minutes}
        label={t("profile.recap_minutes")}
        value={String(recap.minutes)}
      />
      <Tile
        spec={layout.genre}
        label={t("profile.recap_genre")}
        value={recap.genre}
      />
    </section>
  );
}

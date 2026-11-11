import { useEffect, useRef } from "react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { designHeight, designWidth, sizeKey } from "../../lib/gridMetrics";
import type { ModuleSize } from "../../model/types";
import UserIcon from "~icons/ph/user";

interface TasteMatchModuleProps {
  percent: number | null;
  sharedArtists: string[];
  avatarUrls: (string | null)[];
  partnerName?: string | null;
  size?: ModuleSize;
}

interface GlowSpec {
  avatar: 0 | 1;
  x: number;
  y: number;
  width: number;
  height: number;
  from: readonly [number, number];
  to: readonly [number, number];
  band: number;
}

interface Layout {
  title: string;
  text: string;
  percent: string;
  shared: string;
  avatars: string;
  avatar: string;
  overlap: string;
  icon: number;
  glows: readonly GlowSpec[];
}

const SIGMA = 50;
const REACH = SIGMA * 3;
const LEVELS = 7;
const SCALE = 2;
const SOFTNESS = 1;
const SHIFT_X = 50;
const SHIFT_Y = -23;
const DEFAULT_SIZE: ModuleSize = { w: 2, h: 1 };

const TOP_GLOW = {
  from: [0.4774, 0.4292],
  to: [0.3484, 1.8011],
} as const;

const NARROW_BOTTOM_GLOW = {
  from: [0.9739, 0.7101],
  to: [0.1761, 0.0608],
} as const;

const WIDE_BOTTOM_GLOW = {
  from: [0.7239, 0.971],
  to: [0.1761, 0.0608],
} as const;

const FIXED_TEXT = "absolute inset-0 z-10";
const STACKED_TEXT =
  "absolute bottom-[14px] left-[10px] z-10 flex w-[196px] flex-col gap-[2px]";

const LAYOUTS: Record<string, Layout> = {
  "1x1": {
    title: "top-[13px] left-[11px] h-[17px] w-[166px]",
    text: FIXED_TEXT,
    percent:
      "absolute top-[115px] left-[11px] text-[44px] leading-[57.2px] text-white",
    shared:
      "absolute top-[177px] left-[10px] w-[186px] text-[14px] leading-[15.44px] line-clamp-2 pb-[2px]",
    avatars: "top-[61px] left-[11px]",
    avatar: "size-[48px]",
    overlap: "-ml-[16px]",
    icon: 22,
    glows: [
      { avatar: 0, x: -3, y: 0, width: 224, height: 88, band: 29, ...TOP_GLOW },
      {
        avatar: 1,
        x: -4,
        y: 85,
        width: 230,
        height: 138,
        band: 29,
        ...NARROW_BOTTOM_GLOW,
      },
    ],
  },
  "2x1": {
    title: "top-[18px] left-[11px] h-[17px] w-[256px]",
    text: FIXED_TEXT,
    percent:
      "absolute top-[48px] left-[11px] text-[85px] leading-[110.5px] text-white/90",
    shared:
      "absolute top-[167px] left-[11px] w-[186px] text-[16px] leading-[17.64px] line-clamp-2 pb-[2px]",
    avatars: "top-[118px] left-[299px]",
    avatar: "size-[85px]",
    overlap: "-ml-[30px]",
    icon: 36,
    glows: [
      {
        avatar: 1,
        x: 132,
        y: 45,
        width: 318,
        height: 191,
        band: 23.5,
        ...WIDE_BOTTOM_GLOW,
      },
      {
        avatar: 0,
        x: 0,
        y: -9,
        width: 450,
        height: 121,
        band: 23.5,
        ...TOP_GLOW,
      },
    ],
  },
  "1x2": {
    title: "top-[13px] left-[11px] h-[17px] w-[166px]",
    text: STACKED_TEXT,
    percent: "text-[64px] leading-[83.2px] text-white",
    shared: "text-[14px] leading-[15.44px] line-clamp-5 pb-[2px]",
    avatars: "top-[61px] left-[11px]",
    avatar: "size-[88px]",
    overlap: "-ml-[30px]",
    icon: 36,
    glows: [
      {
        avatar: 0,
        x: -3,
        y: 0,
        width: 224,
        height: 200,
        band: 29,
        ...TOP_GLOW,
      },
      {
        avatar: 1,
        x: -4,
        y: 190,
        width: 230,
        height: 260,
        band: 29,
        ...NARROW_BOTTOM_GLOW,
      },
    ],
  },
  "2x2": {
    title: "top-[18px] left-[11px] h-[17px] w-[256px]",
    text: FIXED_TEXT,
    percent:
      "absolute top-[50px] left-[11px] text-[140px] leading-[182px] text-white/90",
    shared:
      "absolute bottom-[18px] left-[11px] w-[186px] text-[16px] leading-[17.64px] line-clamp-5 pb-[2px]",
    avatars: "right-[11px] bottom-[18px]",
    avatar: "size-[140px]",
    overlap: "-ml-[48px]",
    icon: 56,
    glows: [
      {
        avatar: 1,
        x: 132,
        y: 110,
        width: 318,
        height: 340,
        band: 23.5,
        ...WIDE_BOTTOM_GLOW,
      },
      {
        avatar: 0,
        x: 0,
        y: -9,
        width: 450,
        height: 250,
        band: 23.5,
        ...TOP_GLOW,
      },
    ],
  },
};

function regionOf(spec: GlowSpec, cardWidth: number, cardHeight: number) {
  const left = Math.max(spec.x - REACH, -REACH);
  const top = Math.max(spec.y - REACH, -REACH);
  const right = Math.min(spec.x + spec.width + REACH, cardWidth + REACH);
  const bottom = Math.min(spec.y + spec.height + REACH, cardHeight + REACH);
  return { left, top, width: right - left, height: bottom - top };
}

type Region = ReturnType<typeof regionOf>;

function coverTile(image: HTMLImageElement, width: number, height: number) {
  const tile = document.createElement("canvas");
  tile.width = width;
  tile.height = height;
  const scale = Math.max(
    width / image.naturalWidth,
    height / image.naturalHeight,
  );
  const drawnWidth = image.naturalWidth * scale;
  const drawnHeight = image.naturalHeight * scale;
  tile
    .getContext("2d")
    ?.drawImage(
      image,
      (width - drawnWidth) / 2,
      (height - drawnHeight) / 2,
      drawnWidth,
      drawnHeight,
    );
  return tile;
}

function paintBands(
  target: HTMLCanvasElement,
  image: HTMLImageElement,
  spec: GlowSpec,
  region: Region,
) {
  const ctx = target.getContext("2d");
  const width = Math.round(spec.width * SCALE);
  const height = Math.round(spec.height * SCALE);
  const pattern = ctx?.createPattern(coverTile(image, width, height), "repeat");
  if (!ctx || !pattern) return;
  const originX = (spec.x - region.left) * SCALE;
  const originY = (spec.y - region.top) * SCALE;
  const band = spec.band * SCALE;
  for (let index = 0; index * band < height; index++) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(originX, originY + index * band, width, band);
    ctx.clip();
    pattern.setTransform(
      new DOMMatrix().translate(
        originX + index * SHIFT_X * SCALE,
        originY + index * SHIFT_Y * SCALE,
      ),
    );
    ctx.fillStyle = pattern;
    ctx.fillRect(originX, originY, width, height);
    ctx.restore();
  }
}

function levelWeights(index: number) {
  const step = 1 / (LEVELS - 1);
  const at = index * step;
  if (index === 0) {
    return [
      [0, 1],
      [step, 0],
    ];
  }
  if (index === LEVELS - 1) {
    return [
      [1 - step, 0],
      [1, 1],
    ];
  }
  return [
    [at - step, 0],
    [at, 1],
    [at + step, 0],
  ];
}

function paintGlow(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  spec: GlowSpec,
  region: Region,
) {
  if (!image.naturalWidth || !image.naturalHeight) return;
  const width = Math.round(region.width * SCALE);
  const height = Math.round(region.height * SCALE);
  canvas.width = width;
  canvas.height = height;
  const out = canvas.getContext("2d");
  if (!out) return;

  const base = document.createElement("canvas");
  base.width = width;
  base.height = height;
  paintBands(base, image, spec, region);

  const point = (at: readonly [number, number]) =>
    [
      (spec.x + at[0] * spec.width - region.left) * SCALE,
      (spec.y + at[1] * spec.height - region.top) * SCALE,
    ] as const;
  const [fromX, fromY] = point(spec.from);
  const [toX, toY] = point(spec.to);

  out.globalCompositeOperation = "lighter";
  for (let index = 0; index < LEVELS; index++) {
    const level = document.createElement("canvas");
    level.width = width;
    level.height = height;
    const ctx = level.getContext("2d");
    if (!ctx) continue;
    ctx.filter = `blur(${Math.max(SOFTNESS, (index / (LEVELS - 1)) * SIGMA) * SCALE}px)`;
    ctx.drawImage(base, 0, 0);
    ctx.filter = "none";
    const weight = ctx.createLinearGradient(fromX, fromY, toX, toY);
    for (const [at, alpha] of levelWeights(index)) {
      weight.addColorStop(
        Math.min(Math.max(at, 0), 1),
        `rgb(0 0 0 / ${alpha})`,
      );
    }
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = weight;
    ctx.fillRect(0, 0, width, height);
    out.drawImage(level, 0, 0);
  }
}

function ProgressiveGlow({
  src,
  spec,
  cardWidth,
  cardHeight,
}: {
  src: string;
  spec: GlowSpec;
  cardWidth: number;
  cardHeight: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const region = regionOf(spec, cardWidth, cardHeight);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const image = new Image();
    const paint = () =>
      paintGlow(canvas, image, spec, regionOf(spec, cardWidth, cardHeight));
    image.addEventListener("load", paint);
    image.src = src;
    return () => image.removeEventListener("load", paint);
  }, [src, spec, cardWidth, cardHeight]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className="pointer-events-none absolute -z-10 opacity-30"
      style={{
        left: region.left,
        top: region.top,
        width: region.width,
        height: region.height,
      }}
    />
  );
}

function MatchedAvatars({
  urls,
  layout,
}: {
  urls: (string | null)[];
  layout: Layout;
}) {
  return (
    <div className={cn("absolute z-10 flex", layout.avatars)}>
      {urls.slice(0, 2).map((url, index) => {
        const place = index === 0 ? "" : layout.overlap;
        return url ? (
          <img
            key={index}
            src={url}
            alt=""
            draggable={false}
            className={cn(
              "shrink-0 rounded-full object-cover select-none",
              layout.avatar,
              place,
            )}
          />
        ) : (
          <span
            key={index}
            className={cn(
              "flex shrink-0 items-center justify-center rounded-full bg-fill-strong text-text-tertiary backdrop-blur-md",
              layout.avatar,
              place,
            )}
          >
            <UserIcon width={layout.icon} height={layout.icon} />
          </span>
        );
      })}
    </div>
  );
}

export function TasteMatchModule({
  percent,
  sharedArtists,
  avatarUrls,
  partnerName,
  size = DEFAULT_SIZE,
}: TasteMatchModuleProps) {
  const { t } = useTranslation();
  const layout = LAYOUTS[sizeKey(size)] ?? LAYOUTS["2x1"];
  const cardWidth = designWidth(size.w);
  const cardHeight = designHeight(size.h);

  return (
    <section className="relative isolate h-full w-full overflow-hidden rounded-[7px] bg-[rgb(119_119_119/0.05)]">
      {layout.glows.map((spec, index) => {
        const src = avatarUrls[spec.avatar];
        return src ? (
          <ProgressiveGlow
            key={index}
            src={src}
            spec={spec}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
          />
        ) : null;
      })}
      <h3
        className={cn(
          "absolute z-10 m-0 flex items-center truncate text-[20px] leading-[17px] font-[600] text-white",
          layout.title,
        )}
      >
        <span className="truncate">
          {size.w === 1
            ? t("profile.taste_match_short")
            : t("profile.taste_match")}
        </span>
      </h3>
      {size.w === 1 && partnerName ? (
        <span className="absolute top-[36px] left-[11px] z-10 max-w-[166px] truncate text-[13px] leading-[13px] font-[380] text-white/70">
          {t("profile.taste_with", { name: partnerName })}
        </span>
      ) : null}
      <MatchedAvatars urls={avatarUrls} layout={layout} />
      <div className={layout.text}>
        <span className={cn("font-[900]", layout.percent)}>
          {percent === null ? "xx" : percent}%
        </span>
        {sharedArtists.length ? (
          <span className={cn("font-[500] text-white/60", layout.shared)}>
            {t("profile.taste_shared", { artists: sharedArtists.join(", ") })}
          </span>
        ) : null}
      </div>
    </section>
  );
}

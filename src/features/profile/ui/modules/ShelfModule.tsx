import { useCallback, useEffect, useRef } from "react";
import { useTranslation } from "@/languages";
import type { ShelfAlbum } from "../../model/modules";
import type { ModuleSize } from "../../model/types";
import { SliceShiftGlow } from "./SliceShiftGlow";

interface ShelfModuleProps {
  albums: ShelfAlbum[];
  total: number;
  size: ModuleSize;
}

interface ShelfRow {
  top: number;
  height: number;
  coverWidth: number;
  covers: number;
  spines: number;
}

interface ShelfLayout {
  pad: number;
  gap: number;
  titleLeft: number;
  titleTop: number;
  counterRight: number;
  counterTop: number;
  rows: ShelfRow[];
  glow: GlowBox;
  glowOpacity: number;
}

interface GlowBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface Placed {
  album: ShelfAlbum;
  left: number;
  top: number;
  width: number;
  height: number;
  full: boolean;
}

const GLOW_PAD = 80;
const BLUR_AT_TOP = 46.4;
const BLUR_ZERO_AT = 0.9278;
const MIN_SPINE = 18;
const MAX_SPINE = 44;

const GLOW_BANDS = [0, 0.232, 0.464, 0.696, BLUR_ZERO_AT].map(
  (center, index, all) => ({
    blur: BLUR_AT_TOP * ((BLUR_ZERO_AT - center) / BLUR_ZERO_AT),
    from: index === 0 ? null : all[index - 1],
    center,
    to: index === all.length - 1 ? null : all[index + 1],
  }),
);

const LAYOUTS: Record<string, ShelfLayout> = {
  "1x1": {
    pad: 10,
    gap: 6,
    titleLeft: 11,
    titleTop: 11,
    counterRight: 11,
    counterTop: 13,
    rows: [{ top: 71, height: 90, coverWidth: 90, covers: 1, spines: 4 }],
    glow: { left: -9, top: 163, width: 332, height: 58 },
    glowOpacity: 0.3,
  },
  "2x1": {
    pad: 13,
    gap: 8,
    titleLeft: 13,
    titleTop: 12,
    counterRight: 12,
    counterTop: 14,
    rows: [{ top: 52, height: 119, coverWidth: 118, covers: 2, spines: 5 }],
    glow: { left: -6, top: 89, width: 462, height: 140 },
    glowOpacity: 0.15,
  },
  "1x2": {
    pad: 10,
    gap: 6,
    titleLeft: 11,
    titleTop: 11,
    counterRight: 11,
    counterTop: 13,
    rows: [
      { top: 52, height: 201, coverWidth: 201, covers: 1, spines: 0 },
      { top: 263, height: 140, coverWidth: 0, covers: 0, spines: 6 },
    ],
    glow: { left: -9, top: 330, width: 332, height: 120 },
    glowOpacity: 0.3,
  },
  "2x2": {
    pad: 13,
    gap: 8,
    titleLeft: 13,
    titleTop: 12,
    counterRight: 12,
    counterTop: 14,
    rows: [
      { top: 52, height: 170, coverWidth: 170, covers: 2, spines: 2 },
      { top: 230, height: 170, coverWidth: 170, covers: 2, spines: 2 },
    ],
    glow: { left: -6, top: 237, width: 462, height: 220 },
    glowOpacity: 0.15,
  },
};

function bandMask(
  from: number | null,
  center: number,
  to: number | null,
  height: number,
) {
  const at = (fraction: number) => `${GLOW_PAD + fraction * height}px`;
  const stops: string[] = [];
  if (from === null) {
    stops.push(`#000 0px`, `#000 ${at(center)}`);
  } else {
    stops.push(`transparent ${at(from)}`, `#000 ${at(center)}`);
  }
  if (to === null) {
    stops.push(`#000 100%`);
  } else {
    stops.push(`transparent ${at(to)}`);
  }
  return `linear-gradient(to bottom, ${stops.join(", ")})`;
}

function placeAlbums(albums: ShelfAlbum[], layout: ShelfLayout, width: number) {
  const placed: Placed[] = [];
  const content = width - layout.pad * 2;
  let next = 0;

  for (const row of layout.rows) {
    const covers = Math.min(row.covers, albums.length - next);
    let left = layout.pad;
    for (let index = 0; index < covers; index++) {
      placed.push({
        album: albums[next++],
        left,
        top: row.top,
        width: row.coverWidth,
        height: row.height,
        full: true,
      });
      left += row.coverWidth + layout.gap;
    }

    const spines = Math.min(row.spines, albums.length - next);
    if (spines <= 0) continue;
    const room = layout.pad + content - left;
    const fitted = (room - (spines - 1) * layout.gap) / spines;
    const spineWidth = Math.min(MAX_SPINE, Math.max(MIN_SPINE, fitted));
    for (let index = 0; index < spines; index++) {
      placed.push({
        album: albums[next++],
        left,
        top: row.top,
        width: spineWidth,
        height: row.height,
        full: false,
      });
      left += spineWidth + layout.gap;
    }
  }

  return placed;
}

interface ShelfRowView {
  top: number;
  left: number;
  height: number;
  room: number;
  items: Placed[];
}

function shelfRows(placed: Placed[]): ShelfRowView[] {
  const rows = new Map<number, Placed[]>();
  for (const item of placed) {
    rows.set(item.top, [...(rows.get(item.top) ?? []), item]);
  }
  return [...rows.values()].flatMap((items) => {
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) return [];
    return [
      {
        top: first.top,
        left: first.left,
        height: first.height,
        room: last.left + last.width - first.left,
        items,
      },
    ];
  });
}

const MAGNIFY_MIN = 8;
const MAGNIFY_SPREAD = 0.15;
const MAGNIFY_SETTLE_MS = 110;

function fillCapped(weights: number[], amount: number, cap: number): number[] {
  const shares = weights.map(() => 0);
  let open = weights.map((_, index) => index);
  let left = amount;
  while (open.length > 0 && left > 0.001) {
    const total = open.reduce((sum, index) => sum + (weights[index] ?? 0), 0);
    if (total <= 0) break;
    let given = 0;
    const capped: number[] = [];
    for (const index of open) {
      const room = cap - (shares[index] ?? 0);
      const take = Math.min((left * (weights[index] ?? 0)) / total, room);
      shares[index] = (shares[index] ?? 0) + take;
      given += take;
      if (take >= room - 0.001) capped.push(index);
    }
    left -= given;
    if (capped.length === 0) break;
    open = open.filter((index) => !capped.includes(index));
  }
  return shares;
}

function rowWidths(row: ShelfRowView, gap: number, pointer: number | null) {
  const base = row.items.map((item) => item.width);
  if (pointer === null || row.items.length < 2) return base;
  const count = row.items.length;
  const free = row.room - (count - 1) * gap;
  const spread = row.room * MAGNIFY_SPREAD;
  const weights = row.items.map((item) => {
    const center = item.left - row.left + item.width / 2;
    return Math.exp(-(((center - pointer) / spread) ** 2)) + 0.002;
  });
  const extra = fillCapped(
    weights,
    free - count * MAGNIFY_MIN,
    row.height - MAGNIFY_MIN,
  );
  return extra.map((share) => MAGNIFY_MIN + share);
}

function ShelfRow({ row, gap }: { row: ShelfRowView; gap: number }) {
  const items = useRef<(HTMLDivElement | null)[]>([]);
  const current = useRef(row.items.map((item) => item.width));
  const target = useRef(current.current);
  const frame = useRef(0);
  const last = useRef(0);

  const step = useCallback((time: number) => {
    const elapsed = last.current ? Math.min(64, time - last.current) : 16;
    last.current = time;
    const blend = 1 - Math.exp(-elapsed / MAGNIFY_SETTLE_MS);
    let moving = false;
    current.current = current.current.map((width, index) => {
      const goal = target.current[index] ?? width;
      const next = width + (goal - width) * blend;
      const settled = Math.abs(goal - next) < 0.05 ? goal : next;
      if (settled !== goal) moving = true;
      const element = items.current[index];
      if (element) element.style.width = `${settled}px`;
      return settled;
    });
    frame.current = moving ? requestAnimationFrame(step) : 0;
    if (!moving) last.current = 0;
  }, []);

  const aim = useCallback(
    (pointer: number | null) => {
      target.current = rowWidths(row, gap, pointer);
      if (!frame.current) frame.current = requestAnimationFrame(step);
    },
    [row, gap, step],
  );

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const track = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    if (box.width <= 0) return;
    aim(((event.clientX - box.left) / box.width) * row.room);
  };

  return (
    <div
      className="absolute flex"
      style={{
        left: row.left,
        top: row.top,
        width: row.room,
        height: row.height,
        gap,
      }}
      onPointerEnter={track}
      onPointerMove={track}
      onPointerLeave={() => aim(null)}
    >
      {row.items.map((item, index) => (
        <div
          key={item.album.id}
          ref={(element) => {
            items.current[index] = element;
          }}
          className="relative h-full shrink-0 cursor-pointer overflow-hidden rounded-[6px] bg-white/10 [contain:layout_paint]"
          style={{ width: current.current[index] ?? item.width }}
        >
          {item.album.coverUrl ? (
            <img
              src={item.album.coverUrl}
              alt=""
              draggable={false}
              className="absolute top-0 left-1/2 h-full max-w-none -translate-x-1/2 object-cover select-none"
              style={{ width: Math.max(row.height, item.width) }}
            />
          ) : null}
        </div>
      ))}
    </div>
  );
}

function Glow({
  src,
  box,
  opacity,
}: {
  src: string;
  box: GlowBox;
  opacity: number;
}) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -z-10 isolate select-none"
      style={{
        left: box.left - GLOW_PAD,
        top: box.top - GLOW_PAD,
        width: box.width + GLOW_PAD * 2,
        height: box.height + GLOW_PAD * 2,
        opacity,
      }}
    >
      {GLOW_BANDS.map((band) => {
        const mask = bandMask(band.from, band.center, band.to, box.height);
        return (
          <div
            key={band.center}
            className="absolute inset-0 isolate"
            style={{ maskImage: mask, WebkitMaskImage: mask }}
          >
            <div
              className="absolute isolate"
              style={{
                inset: GLOW_PAD,
                filter: `blur(${Math.max(band.blur, 0.5)}px)`,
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

export function ShelfModule({ albums, total, size }: ShelfModuleProps) {
  const { t } = useTranslation();
  const key = `${size.w}x${size.h}`;
  const layout = LAYOUTS[key] ?? LAYOUTS["2x1"];
  const width = size.w === 2 ? 450 : 221;
  const placed = placeAlbums(albums, layout, width);
  const spines = placed.filter((item) => !item.full);
  const covers = placed.length - spines.length;
  const featured = spines[0] ?? placed[0];
  const more = spines.length > 0 ? spines.length - 1 : covers - 1;
  const caption = featured
    ? more > 0
      ? t("profile.shelf_more", { title: featured.album.title, count: more })
      : featured.album.title
    : "";
  const firstRowCovers = placed.filter(
    (item) => item.full && item.top === layout.rows[0].top,
  );
  const glowSrc = (firstRowCovers[firstRowCovers.length - 1] ?? placed[0])
    ?.album.coverUrl;

  return (
    <section
      data-size={key}
      className="relative isolate h-full w-full overflow-hidden rounded-[7px] bg-[rgb(119_119_119/0.05)]"
    >
      {glowSrc ? (
        <Glow src={glowSrc} box={layout.glow} opacity={layout.glowOpacity} />
      ) : null}
      <h3
        className="absolute m-0 truncate text-[16px] leading-[15.62px] font-[600] tracking-[-0.16px] text-white"
        style={{
          left: layout.titleLeft,
          top: layout.titleTop,
          right: layout.counterRight + 70,
        }}
      >
        {t("profile.shelf_title")}
      </h3>
      <span
        className="absolute text-[12px] leading-[11.72px] font-[500] tracking-[-0.12px] whitespace-nowrap text-white/70"
        style={{ right: layout.counterRight, top: layout.counterTop }}
      >
        {t("profile.shelf_count", { shown: placed.length, total })}
      </span>
      {shelfRows(placed).map((row) => (
        <ShelfRow key={row.top} row={row} gap={layout.gap} />
      ))}
      {caption ? (
        <p className="absolute right-[11px] bottom-[13px] left-[11px] m-0 truncate text-[12px] leading-[11.72px] font-[400] tracking-[-0.12px] text-white/70">
          {caption}
        </p>
      ) : null}
    </section>
  );
}

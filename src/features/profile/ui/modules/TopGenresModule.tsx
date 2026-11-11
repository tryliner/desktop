import type { CSSProperties } from "react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { GenreStat } from "../../model/modules";
import type { ModuleSize } from "../../model/types";
import { SliceShiftGlow } from "./SliceShiftGlow";

interface TopGenresModuleProps {
  genres: GenreStat[];
  size: ModuleSize;
}

interface ChipScale {
  height: number;
  rank: number;
  name: number;
  padding: number;
  nameWeight: number;
}

const GLOW_SOURCE = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><defs><radialGradient id="a" cx="0.5" cy="1" r="0.9"><stop offset="0" stop-color="#6d68e0" stop-opacity="1"/><stop offset="0.5" stop-color="#6d68e0" stop-opacity="0.6"/><stop offset="1" stop-color="#6d68e0" stop-opacity="0"/></radialGradient><radialGradient id="b" cx="0.12" cy="1" r="0.55"><stop offset="0" stop-color="#cbd5e0" stop-opacity="0.9"/><stop offset="1" stop-color="#cbd5e0" stop-opacity="0"/></radialGradient></defs><rect width="320" height="320" fill="url(#a)"/><rect width="320" height="320" fill="url(#b)"/></svg>',
)}`;

const SOFT_GLOW =
  "radial-gradient(55% 50% at 20% 100%, rgb(190 205 224/0.2), transparent 100%), linear-gradient(to bottom, transparent 0%, rgb(80 78 224/0.11) 40%, rgb(80 78 224/0.18) 100%)";

const BAND_MASK =
  "linear-gradient(to top, #000 0, #000 18px, transparent 64px)";

function chipScale(height: number, nameWeight: number): ChipScale {
  return {
    height,
    rank: Math.round(height * 0.45),
    name: Math.round(height * 0.54),
    padding: Math.round(height * 0.42),
    nameWeight,
  };
}

function scaleFor(size: ModuleSize, count: number): ChipScale {
  if (size.w === 1 && size.h === 1) {
    return {
      height: 26,
      rank: 14,
      name: 17,
      padding: 10.5,
      nameWeight: 400,
    };
  }
  if (size.w === 2 && size.h === 1) {
    return {
      height: 44,
      rank: 20,
      name: 23,
      padding: 18.5,
      nameWeight: 450,
    };
  }
  if (size.w === 1) {
    const fit = Math.floor((396 - (count - 1) * 3) / Math.max(count, 1));
    return chipScale(Math.max(30, Math.min(38, fit)), 450);
  }
  return chipScale(count <= 8 ? 56 : 50, 450);
}

function GenreChip({
  rank,
  name,
  scale,
}: {
  rank: number;
  name: string;
  scale: ChipScale;
}) {
  return (
    <li
      className="m-0 flex max-w-full items-center gap-[9px] overflow-hidden rounded-full bg-[rgb(161_161_161/0.05)]"
      style={{ height: scale.height, paddingInline: scale.padding }}
    >
      <span
        className="shrink-0 leading-none font-[400] text-white tabular-nums"
        style={{ fontSize: scale.rank }}
      >
        {rank}.
      </span>
      <span
        className="min-w-0 truncate leading-[1.3] text-white"
        style={{ fontSize: scale.name, fontWeight: scale.nameWeight }}
      >
        {name}
      </span>
    </li>
  );
}

const GLOW_TOP: Record<string, number> = {
  "1x1": 83,
  "2x1": 45,
  "1x2": 190,
  "2x2": 170,
};

export function TopGenresModule({ genres, size }: TopGenresModuleProps) {
  const { t } = useTranslation();
  const key = `${size.w}x${size.h}`;
  const wide = size.w === 2;
  const tall = size.h === 2;
  const list = genres.slice(0, size.w === 1 && size.h === 1 ? 6 : 10);
  const scale = scaleFor(size, list.length);
  const spread =
    list.length > 1
      ? Math.floor((396 - list.length * scale.height) / (list.length - 1))
      : 3;
  const rowGap = wide
    ? tall
      ? 12
      : 9
    : tall
      ? Math.max(3, Math.min(10, spread))
      : 2;
  const listHeight = wide
    ? tall
      ? 450 - 51 - 16
      : 3 * scale.height + 2 * rowGap
    : undefined;
  const glowBox: CSSProperties = {
    left: wide ? -9 : -177,
    top: GLOW_TOP[key],
    bottom: -24,
    width: 469,
  };

  return (
    <section
      data-size={key}
      className="relative isolate h-full w-full overflow-hidden rounded-[7px] bg-[rgb(119_119_119/0.05)]"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -z-10"
        style={{
          top: GLOW_TOP[key] - 40,
          bottom: 0,
          backgroundImage: SOFT_GLOW,
          filter: "blur(14px)",
        }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-[90px] opacity-40"
        style={{ maskImage: BAND_MASK, WebkitMaskImage: BAND_MASK }}
      >
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="absolute"
            style={{ ...glowBox, top: undefined, height: 220, bottom: -60 }}
          >
            <SliceShiftGlow
              src={GLOW_SOURCE}
              className="inset-0 size-full blur-[5px]"
            />
          </div>
        </div>
      </div>
      <h3 className="absolute top-[13px] left-[11px] m-0 -my-[3px] py-[3px] text-[20px] leading-[19.53px] font-[600] tracking-[-1px] whitespace-nowrap text-white/80">
        {t("profile.top_genres")}
      </h3>
      <ol
        className={cn(
          "absolute m-0 flex list-none p-0",
          wide
            ? "top-[51px] left-[11px] w-[428px] flex-wrap content-start gap-x-[5px] overflow-hidden"
            : "top-[40px] left-[8px] w-[205px] flex-col items-start",
        )}
        style={{ rowGap, height: listHeight }}
      >
        {list.map((genre, index) => (
          <GenreChip
            key={`${genre.name}-${index}`}
            rank={index + 1}
            name={genre.name}
            scale={scale}
          />
        ))}
      </ol>
    </section>
  );
}

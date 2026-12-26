import { memo, useState } from "react";
import CoverImage from "@/features/covers/ui/CoverImage";
import { cn } from "@/shared/lib";
import type { DiscoverCoverMeta } from "../data/catalog";

export interface DiscoverCoverProps {
  meta: DiscoverCoverMeta;
  coverUrl?: string;
  compact?: boolean;
  className?: string;
}

const headlineStyle: React.CSSProperties = {
  fontFamily: "var(--font-roboto-flex), sans-serif",
  fontWeight: 649,
  fontVariationSettings:
    "'wght' 649, 'XOPQ' 100, 'YTAS' 739, 'YTDE' -224, 'YTLC' 494, 'YTUC' 667, 'wdth' 135, 'opsz' 144",
  lineHeight: 0.9,
  letterSpacing: "-0.03em",
};

function compactGlyph(meta: DiscoverCoverMeta): {
  top: string;
  bottom?: string;
} {
  if (meta.kind === "chart") {
    const isViral = meta.badge.includes("VIRAL");
    const sub =
      meta.sublabel === "GLOBAL"
        ? "GLB"
        : meta.sublabel === "POLAND"
          ? "PL"
          : meta.sublabel === "USA"
            ? "US"
            : meta.sublabel === "UK"
              ? "UK"
              : (meta.sublabel ?? "").slice(0, 3);
    return { top: isViral ? "V50" : "50", bottom: sub || undefined };
  }
  const firstWord = meta.headline.split(/\s+/)[0] || "MIX";
  return {
    top: firstWord.slice(0, 4),
    bottom: meta.kind === "custom" ? "MIX" : undefined,
  };
}

function DiscoverCover({
  meta,
  coverUrl,
  compact = false,
  className,
}: DiscoverCoverProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [c1, c2, c3] = meta.palette;
  const lines = meta.headline.split("\n");
  const isLongHeadline = lines.some((line) => line.length >= 7);

  if (compact) {
    const glyph = compactGlyph(meta);
    return (
      <div
        className={cn(
          "relative isolate flex h-full w-full flex-col items-center justify-center overflow-hidden rounded-control select-none",
          className,
        )}
        style={{
          background: `radial-gradient(circle at 18% 15%, ${c3} 0%, transparent 62%), linear-gradient(135deg, ${c1} 0%, ${c2} 60%, #09090b 100%)`,
        }}
      >
        <span
          className="text-[13px] font-bold tracking-tight text-white leading-none drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]"
          style={headlineStyle}
        >
          {glyph.top}
        </span>
        {glyph.bottom && (
          <span className="mt-[2px] text-[8.5px] font-semibold tracking-[0.08em] text-white/85 leading-none uppercase">
            {glyph.bottom}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative isolate aspect-square w-full overflow-hidden rounded-control select-none",
        className,
      )}
      style={{
        background: `radial-gradient(circle at 85% 18%, ${c3}cc 0%, transparent 58%), radial-gradient(circle at 15% 88%, ${c2}dd 0%, transparent 60%), linear-gradient(145deg, ${c1} 0%, ${c2} 55%, #09090b 100%)`,
      }}
    >
      {coverUrl && (
        <CoverImage
          src={coverUrl}
          alt={meta.sublabel || meta.headline}
          fill
          sizes="180px"
          className={cn(
            "object-cover mix-blend-luminosity transition-all duration-500 group-hover:scale-[1.03]",
            imageLoaded ? "opacity-[0.34]" : "opacity-0",
          )}
          onLoad={() => setImageLoaded(true)}
        />
      )}

      {/* soft dark veil at bottom so typography always stays crisp */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "linear-gradient(180deg, rgba(0,0,0,0.06) 0%, rgba(0,0,0,0.12) 48%, rgba(0,0,0,0.52) 100%)",
        }}
      />

      {/* Liner mark */}
      <svg
        viewBox="0 0 45 35"
        className="pointer-events-none absolute top-[12px] left-[12px] h-[16px] w-[20px] fill-white/85"
      >
        <path d="M4 0C1.79086 0 0 1.79086 0 4V27.2081C0 30.2751 3.30951 32.201 5.97608 30.6859L13.9629 26.1478C16.6295 24.6327 19.939 26.5587 19.939 29.6256V31C19.939 33.2091 21.7298 35 23.939 35H41C43.2091 35 45 33.2091 45 31V27.5586C45 25.3494 43.2091 23.5586 41 23.5586H35.2783C33.0691 23.5586 31.2783 21.7677 31.2783 19.5586V10.0519C31.2783 6.98497 27.9688 5.05899 25.3022 6.57411L17.3153 11.1121C14.6488 12.6273 11.3393 10.7013 11.3393 7.63433V4C11.3393 1.79086 9.54843 0 7.33929 0H4Z" />
      </svg>

      {/* top-right category tag */}
      <span className="pointer-events-none absolute top-[12px] right-[12px] rounded-[5px] bg-black/28 px-[6px] py-[2px] text-[9.5px] font-semibold tracking-[0.08em] text-white/90 uppercase backdrop-blur-[8px]">
        {meta.badge}
      </span>

      {/* editorial bottom typography */}
      <div className="pointer-events-none absolute inset-x-[12px] bottom-[12px] flex flex-col gap-[4px]">
        <div
          className={cn(
            "flex flex-col text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.35)]",
            meta.kind === "chart"
              ? "text-[34px]"
              : isLongHeadline
                ? "text-[26px]"
                : "text-[32px]",
          )}
          style={headlineStyle}
        >
          {lines.map((line, idx) => (
            <span key={`${line}-${idx}`} className="truncate">
              {line}
            </span>
          ))}
        </div>

        {meta.sublabel && (
          <span className="truncate text-[11px] font-semibold tracking-[0.12em] text-white/85 uppercase">
            {meta.sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

export default memo(DiscoverCover);

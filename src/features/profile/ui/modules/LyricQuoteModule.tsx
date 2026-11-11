import { useLayoutEffect, useRef } from "react";
import { cn } from "@/shared/lib";
import type { ModuleSize, ProfileTrack } from "../../model/types";
import { SliceShiftGlow } from "./SliceShiftGlow";

interface LyricQuoteModuleProps {
  track: ProfileTrack;
  line: string;
  size: ModuleSize;
}

interface GlowSpec {
  left: number;
  width: number;
  height: number;
  bleed: number;
  sharpAt: number;
  softAt: number;
}

interface Layout {
  glyph: boolean;
  chipLeft: number;
  textLeft: number;
  textRight: number;
  textTop: number;
  maxFont: number;
  glow: GlowSpec;
}

const NARROW_GLOW: GlowSpec = {
  left: -30,
  width: 290,
  height: 180,
  bleed: 42,
  sharpAt: -29,
  softAt: 151,
};

const WIDE_GLOW: GlowSpec = {
  left: -18,
  width: 468,
  height: 140,
  bleed: 41,
  sharpAt: -11,
  softAt: 86,
};

const LAYOUTS: Record<string, Layout> = {
  "1x1": {
    glyph: false,
    chipLeft: 13,
    textLeft: 13,
    textRight: 15,
    textTop: 59,
    maxFont: 22,
    glow: NARROW_GLOW,
  },
  "2x1": {
    glyph: true,
    chipLeft: 48,
    textLeft: 15,
    textRight: 15,
    textTop: 61,
    maxFont: 28,
    glow: WIDE_GLOW,
  },
  "1x2": {
    glyph: true,
    chipLeft: 48,
    textLeft: 15,
    textRight: 15,
    textTop: 61,
    maxFont: 30,
    glow: { ...NARROW_GLOW, height: 300, softAt: 200 },
  },
  "2x2": {
    glyph: true,
    chipLeft: 48,
    textLeft: 15,
    textRight: 15,
    textTop: 61,
    maxFont: 40,
    glow: { ...WIDE_GLOW, height: 300, softAt: 170 },
  },
};

const MIN_FONT = 11;
const LINE_HEIGHT = 0.976;
const BLUR_MAX = 50;
const BLUR_LEVELS = 12;
const GLOW_PAD = 110;

function blurMask(index: number, ys: number[]) {
  const at = (level: number) => `${ys[level]! + GLOW_PAD}px`;
  const last = BLUR_LEVELS;
  if (index === 0) {
    return `linear-gradient(180deg, transparent ${at(1)}, #000 ${at(1)}, #000 100%)`;
  }
  if (index === last) {
    return `linear-gradient(180deg, #000 0px, #000 ${at(last)}, transparent ${at(last - 1)}, transparent 100%)`;
  }
  return `linear-gradient(180deg, transparent ${at(index + 1)}, #000 ${at(index + 1)}, #000 ${at(index)}, transparent ${at(index - 1)}, transparent 100%)`;
}

function Glow({ src, spec }: { src: string; spec: GlowSpec }) {
  const start = spec.height - spec.bleed - spec.sharpAt;
  const end = spec.height - spec.bleed - spec.softAt;
  const ys = Array.from(
    { length: BLUR_LEVELS + 1 },
    (_, level) => start + ((end - start) * level) / BLUR_LEVELS,
  );

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute z-0 isolate opacity-30"
      style={{
        left: spec.left,
        width: spec.width,
        height: spec.height,
        bottom: -spec.bleed,
      }}
    >
      {ys.map((_, level) => {
        const mask = blurMask(level, ys);
        const blur = (BLUR_MAX * level) / BLUR_LEVELS;
        return (
          <div
            key={level}
            className="absolute isolate"
            style={{
              inset: -GLOW_PAD,
              maskImage: mask,
              WebkitMaskImage: mask,
            }}
          >
            <div
              className="absolute isolate"
              style={{
                inset: GLOW_PAD,
                filter: blur ? `blur(${blur}px)` : undefined,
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

function QuoteGlyph() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 17.105 15.51"
      className="absolute top-[22.07px] left-[15.6px] h-[15.51px] w-[17.105px] text-white/70"
      fill="currentColor"
    >
      <path d="M3.55 15.51C1.4 15.51 0 13.9 0 11.8c0-3.5 2.3-8.2 6.5-11.8l1.6 1.5C6.3 3.2 5.2 5 5 6.7c2 .1 3.3 1.6 3.3 3.8 0 2.9-2 5-4.75 5Z" />
      <path d="M12.3 15.51c-2.15 0-3.55-1.61-3.55-3.71 0-3.5 2.3-8.2 6.5-11.8l1.6 1.5c-1.8 1.7-2.9 3.5-3.1 5.2 2 .1 3.3 1.6 3.3 3.8 0 2.9-2 5-4.75 5Z" />
    </svg>
  );
}

function Cover({ src }: { src: string }) {
  if (!src) {
    return <div className="size-8 shrink-0 rounded-[6px] bg-white/10" />;
  }
  return (
    <img
      src={src}
      alt=""
      draggable={false}
      className="size-8 shrink-0 rounded-[6px] object-cover select-none"
    />
  );
}

function FitLyric({
  line,
  maxFont,
  balanced,
}: {
  line: string;
  maxFont: number;
  balanced: boolean;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLParagraphElement>(null);

  useLayoutEffect(() => {
    const box = boxRef.current;
    const text = textRef.current;
    if (!box || !text) return;

    const fits = (font: number) => {
      text.style.fontSize = `${font}px`;
      return text.offsetHeight <= box.clientHeight;
    };

    const fit = () => {
      text.style.display = "";
      text.style.overflow = "";
      text.style.removeProperty("-webkit-line-clamp");
      if (!box.clientHeight) return;
      let low = MIN_FONT;
      let high = maxFont;
      if (fits(high)) return;
      while (high - low > 0.25) {
        const mid = (low + high) / 2;
        if (fits(mid)) low = mid;
        else high = mid;
      }
      if (fits(low)) return;
      text.style.fontSize = `${MIN_FONT}px`;
      const lines = Math.max(
        1,
        Math.floor(box.clientHeight / (MIN_FONT * LINE_HEIGHT)),
      );
      text.style.display = "-webkit-box";
      text.style.overflow = "hidden";
      text.style.setProperty("-webkit-box-orient", "vertical");
      text.style.setProperty("-webkit-line-clamp", String(lines));
    };

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(box);
    void document.fonts.ready.then(fit);
    return () => observer.disconnect();
  }, [line, maxFont]);

  return (
    <div ref={boxRef} className="absolute inset-0 flex flex-col justify-end">
      <p
        ref={textRef}
        style={{ fontSize: maxFont, lineHeight: LINE_HEIGHT }}
        className={cn(
          "m-0 w-full shrink-0 font-[600] tracking-[-0.01em] break-words text-white/80",
          balanced && "text-balance",
        )}
      >
        {line}
      </p>
    </div>
  );
}

export function LyricQuoteModule({ track, line, size }: LyricQuoteModuleProps) {
  const layout = LAYOUTS[`${size.w}x${size.h}`] ?? LAYOUTS["1x1"]!;

  return (
    <section
      data-size={`${size.w}x${size.h}`}
      className="relative isolate size-full overflow-hidden rounded-[4px] bg-[rgb(119_119_119/0.05)]"
    >
      {track.coverUrl ? <Glow src={track.coverUrl} spec={layout.glow} /> : null}
      {layout.glyph ? <QuoteGlyph /> : null}
      <header
        className="absolute top-[15px] right-[13px] z-10 flex h-8 items-center gap-[7px]"
        style={{ left: layout.chipLeft }}
      >
        <Cover src={track.coverUrl} />
        <div className="flex min-w-0 flex-1 flex-col -mt-[0.5px]">
          <p className="m-0 truncate text-[13px] leading-[12.7px] font-[600] tracking-[-0.13px] text-white">
            {track.title}
          </p>
          <p className="m-0 mt-[4.3px] truncate text-[12px] leading-[11.7px] font-[500] tracking-[-0.12px] text-white/70">
            {track.artist}
          </p>
        </div>
      </header>
      <div
        className="absolute z-10 bottom-[15px]"
        style={{
          left: layout.textLeft,
          right: layout.textRight,
          top: layout.textTop,
        }}
      >
        <FitLyric
          line={line}
          maxFont={layout.maxFont}
          balanced={size.w === 2}
        />
      </div>
    </section>
  );
}

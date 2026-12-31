import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CoverImage } from "@/entities/cover";
import { useWrappedReport } from "@/features/wrapped/hooks/useWrappedReport";
import { useWrappedStore } from "@/features/wrapped/store/wrappedStore";
import { useTranslation } from "@/languages";
import { mediaUrl } from "@/shared/api";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import { useAccentStore } from "@/shared/preferences/accentStore";
import { cardLight } from "../lib/cardLight";
import WrappedCardArt from "./WrappedCardArt";

const MARK =
  "M4 0C1.79086 0 0 1.79086 0 4V27.2081C0 30.2751 3.30951 32.201 5.97608 30.6859L13.9629 26.1478C16.6295 24.6327 19.939 26.5587 19.939 29.6256V31C19.939 33.2091 21.7298 35 23.939 35H41C43.2091 35 45 33.2091 45 31V27.5586C45 25.3494 43.2091 23.5586 41 23.5586H35.2783C33.0691 23.5586 31.2783 21.7677 31.2783 19.5586V10.0519C31.2783 6.98497 27.9688 5.05899 25.3022 6.57411L17.3153 11.1121C14.6488 12.6273 11.3393 10.7013 11.3393 7.63433V4C11.3393 1.79086 9.54843 0 7.33929 0H4Z";

const titleStyle: React.CSSProperties = {
  fontFamily: "var(--font-roboto-flex), sans-serif",
  fontWeight: 771,
  fontVariationSettings:
    "'wght' 771, 'GRAD' 0, 'XOPQ' 100, 'wdth' 151, 'opsz' 144",
};

// the year's top track in the middle, the next ones fanned out behind it
const FAN = [
  { x: 0, y: 0, rotate: 0, side: 128 },
  { x: -37, y: 7, rotate: -7.5, side: 114 },
  { x: 37, y: 7, rotate: 7.5, side: 114 },
  { x: -68, y: 24, rotate: -15, side: 101 },
  { x: 68, y: 24, rotate: 15, side: 101 },
];
const FAN_SPREAD = 1.14;
const FAN_SPRING = { type: "spring", duration: 0.6, bounce: 0.28 } as const;

function FanCover({ src }: { src: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <span className="relative block h-full w-full overflow-hidden rounded-[10px]">
      <CoverImage
        src={src}
        alt=""
        fill
        sizes="128px"
        className={`object-cover transition-opacity duration-300 ${loaded ? "opacity-100" : "opacity-0"}`}
        onLoad={() => setLoaded(true)}
      />
    </span>
  );
}

/** Liner Wrapped on home: as wide as two of the mixes it leads */
export default function WrappedEntry() {
  const { t } = useTranslation();
  const report = useWrappedReport();
  const show = useWrappedStore((state) => state.show);
  const inRoom = usePlayerStore((state) => Boolean(state.room));
  const accent = useAccentStore((state) => state.accent);
  const { ray, year } = useMemo(() => cardLight(accent), [accent]);

  if (!report || inRoom) return null;

  const covers = report.tracks
    .flatMap(({ track }) => track.cover?.url ?? [])
    .slice(0, FAN.length);

  return (
    <motion.button
      type="button"
      onClick={() => show(report)}
      aria-label={`Liner Wrapped, ${t("home.wrapped", { year: report.year })}`}
      initial="closed"
      animate="open"
      whileHover="hover"
      className="w-[378px] shrink-0 cursor-pointer self-start border-0 bg-transparent p-0 text-left select-none"
    >
      <span
        className="relative isolate block h-[175px] overflow-hidden rounded-control bg-(--night) text-white"
        style={
          {
            "--ray": ray,
            "--night": "color-mix(in srgb, var(--ray) 20%, #0f0f0f)",
          } as React.CSSProperties
        }
      >
        <WrappedCardArt mark={MARK} />

        {covers.map((cover, index) => {
          const { x, y, rotate, side } = FAN[index]!;
          return (
            <motion.span
              key={cover}
              aria-hidden
              className="absolute rounded-[13px] bg-(--night) p-[3px]"
              style={{
                width: side + 6,
                height: side + 6,
                right: 103 - side / 2 - 3,
                top: 123 - side / 2 - 3,
                zIndex: FAN.length - index,
              }}
              variants={{
                closed: { x: 0, y: 0, rotate: 0 },
                open: { x, y, rotate },
                hover: { x: x * FAN_SPREAD, y, rotate: rotate * FAN_SPREAD },
              }}
              transition={FAN_SPRING}
            >
              <FanCover src={mediaUrl(cover)} />
            </motion.span>
          );
        })}

        <span
          className="absolute inset-x-[14px] top-[14px] z-10 flex items-center justify-between text-[14px] leading-none"
          style={titleStyle}
        >
          <svg viewBox="0 0 45 35" className="h-[17px] w-[22px] fill-white">
            <path d={MARK} />
          </svg>
          Liner Wrapped
        </span>

        <span
          className="absolute bottom-[14px] left-[14px] z-10 flex flex-col text-[36px] leading-[0.8] tracking-[-0.01em]"
          style={titleStyle}
        >
          <span>{t("home.wrapped", { year: "" }).trim()}</span>
          <span style={{ color: year }}>{report.year}</span>
        </span>
      </span>
      <span className="mt-[8px] flex flex-col">
        <span className="truncate text-label font-[500] text-text-primary">
          {t("home.wrappedTitle")}
        </span>
        <span className="truncate text-body text-text-tertiary">
          {t("home.wrappedSubtitle", { year: report.year })}
        </span>
      </span>
    </motion.button>
  );
}

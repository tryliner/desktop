import { motion } from "framer-motion";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { WAVE_EASE, WAVE_PRESS, WAVE_SLIDE } from "./motion";

function TuneGlyph() {
  return (
    <svg
      aria-hidden
      width="48"
      height="32"
      viewBox="-20 -10 60 40"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
    >
      <path d="M4 3v3M4 10v7M2 7.5h4M10 3v1M10 8v9M8 5.5h4M16 3v8M16 15v2M14 13h4" />
    </svg>
  );
}

export default function WaveGenrePill({
  genre,
  selected,
  pillId,
  onSelect,
  onOpen,
}: {
  genre: string | null;
  selected: boolean;
  pillId: string;
  onSelect: () => void;
  onOpen: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div
      className={cn(
        "relative inline-flex h-[32px] items-stretch rounded-full text-body font-[500] leading-none transition-colors duration-200",
        selected
          ? "text-chip-selected-text"
          : "wave-tune-glow bg-wave-chip text-wave-text hover:bg-wave-chip-hover",
      )}
    >
      {selected ? (
        <motion.span
          aria-hidden
          layoutId={pillId}
          transition={WAVE_SLIDE}
          className="absolute inset-0 bg-chip-selected"
          style={{ borderRadius: 999 }}
        />
      ) : null}
      {genre ? (
        <button
          type="button"
          aria-pressed={selected}
          onClick={onSelect}
          className="relative cursor-pointer rounded-full border-0 bg-transparent py-0 pr-[2px] pl-[15px] whitespace-nowrap text-inherit"
        >
          {genre}
        </button>
      ) : null}
      <motion.button
        type="button"
        whileTap={WAVE_PRESS}
        transition={WAVE_EASE}
        aria-label={t("wave_config.pick_genre")}
        onClick={onOpen}
        className={cn(
          "relative inline-flex cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-inherit",
          genre ? "w-[38px]" : "w-[48px]",
        )}
      >
        <TuneGlyph />
      </motion.button>
    </div>
  );
}

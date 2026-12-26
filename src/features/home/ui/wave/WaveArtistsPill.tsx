import { AnimatePresence, motion } from "framer-motion";
import { AddLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import WaveArtistAvatar, { type WaveArtist } from "./WaveArtistAvatar";
import { WAVE_EASE, WAVE_PRESS, WAVE_SLIDE } from "./motion";

export default function WaveArtistsPill({
  artists,
  selected,
  prominent = false,
  pillId,
  onSelect,
  onOpen,
}: {
  artists: WaveArtist[];
  selected: boolean;
  prominent?: boolean;
  pillId: string;
  onSelect: () => void;
  onOpen: () => void;
}) {
  const { t } = useTranslation();
  const empty = artists.length === 0;
  const active = selected && !empty;

  return (
    <div
      className={cn(
        "relative inline-flex h-[32px] items-stretch rounded-full text-body font-[500] leading-none transition-colors duration-200",
        active
          ? "text-chip-selected-text"
          : prominent
            ? "bg-btn-primary-bg text-btn-primary-text hover:brightness-110"
            : "bg-wave-chip text-wave-text backdrop-blur-[14px] has-[[data-body]:hover]:bg-wave-chip-hover",
      )}
    >
      {active ? (
        <motion.span
          aria-hidden
          layoutId={pillId}
          transition={WAVE_SLIDE}
          className="absolute inset-0 bg-chip-selected"
          style={{ borderRadius: 999 }}
        />
      ) : null}
      <motion.button
        type="button"
        aria-pressed={active}
        onClick={empty ? onOpen : onSelect}
        data-body
        className={cn(
          "relative inline-flex cursor-pointer items-center rounded-full border-0 bg-transparent py-0 pr-[7px] text-inherit",
          empty ? "pl-[15px]" : "pl-[6px]",
        )}
      >
        {empty ? null : (
          <span className="relative mr-[7px] flex items-center">
            <AnimatePresence initial={false} mode="popLayout">
              {artists.slice(0, 3).map((artist, index) => (
                <motion.span
                  key={artist.id}
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={WAVE_EASE}
                  className="h-[20px] w-[20px] overflow-hidden rounded-full bg-wave-placeholder"
                  style={{ marginLeft: index === 0 ? 0 : -8, zIndex: index }}
                >
                  <WaveArtistAvatar
                    artist={artist}
                    initialClassName="text-micro"
                  />
                </motion.span>
              ))}
            </AnimatePresence>
          </span>
        )}
        <span className="wave-cap-box relative whitespace-nowrap">
          {empty
            ? t("wave_config.add_artist")
            : t("wave_config.artists", { count: artists.length })}
        </span>
      </motion.button>
      <motion.button
        type="button"
        whileTap={WAVE_PRESS}
        transition={WAVE_EASE}
        aria-label={t("wave_config.add_artist")}
        onClick={onOpen}
        className="group/add relative inline-flex cursor-pointer items-center rounded-full border-0 bg-transparent py-0 pr-[5px] pl-0 text-inherit"
      >
        <span
          className={cn(
            "flex h-[24px] w-[24px] items-center justify-center rounded-full transition-[background-color,color] duration-200",
            active
              ? "text-chip-selected-text/60 group-hover/add:bg-chip-selected-text/10 group-hover/add:text-chip-selected-text"
              : prominent
                ? "text-btn-primary-text"
                : "text-wave-subtle group-hover/add:bg-wave-fill-hover group-hover/add:text-white",
          )}
        >
          <AddLine size={16} />
        </span>
      </motion.button>
    </div>
  );
}

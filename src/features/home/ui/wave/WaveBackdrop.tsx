import { memo } from "react";
import { motion } from "framer-motion";
import waveBackdropImg from "@/assets/my-wave-backdrop.png";
import { WAVE_EASE } from "./motion";

const fadeTo = (percent: number) =>
  `color-mix(in srgb, var(--color-wave-surface) ${percent}%, transparent)`;

const SHADE = `linear-gradient(to bottom, transparent 24%, ${fadeTo(30)} 45%, ${fadeTo(72)} 66%, var(--color-wave-surface) 92%)`;

const FADE = "linear-gradient(to bottom, #000 84%, transparent 99%)";

const SHAPE_URL = `url(${waveBackdropImg})`;

const SHAPE_MASK = {
  maskImage: SHAPE_URL,
  WebkitMaskImage: SHAPE_URL,
  maskSize: "cover",
  WebkitMaskSize: "cover",
  maskPosition: "top center",
  WebkitMaskPosition: "top center",
  maskRepeat: "no-repeat",
  WebkitMaskRepeat: "no-repeat",
} as const;

function HomeShape() {
  return (
    <div className="h-full w-full scale-[1.06] opacity-55 blur-[26px] dark:opacity-50">
      <div
        className="h-full w-full bg-accent-brand-text dark:bg-accent-brand"
        style={SHAPE_MASK}
      />
    </div>
  );
}

function WaveBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 h-[344px] overflow-hidden select-none"
    >
      <motion.div
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={WAVE_EASE}
        style={{ maskImage: FADE, WebkitMaskImage: FADE }}
      >
        <HomeShape />
      </motion.div>
      <div className="absolute inset-0" style={{ background: SHADE }} />
    </div>
  );
}

export default memo(WaveBackdrop);

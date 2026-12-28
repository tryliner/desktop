import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  DeviceIcon,
  EqualizerPicker,
  SpeedPitchPicker,
  NO_PLACEMENT,
  OutputLabel,
  OutputPicker,
  PlayerPopup,
  POPUP_WIDTH,
  useRemoteOutput,
  VolumePicker,
  type PopupPlacement,
} from "@/features/player";
import { PlaybackSpeed, Tuning2 } from "@solar-icons/react";
import { isEqActive } from "@/shared/playback/engine/equalizer";
import { useSound } from "@/shared/playback/link/useSound";
import { usePlayerStore } from "@/shared/playback/store/playerStore";
import { useTranslation } from "@/languages";
import { useOutputNear } from "@/shared/playback/link";

const FADE = { duration: 0.2, ease: "easeOut" } as const;
const ROW = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: FADE,
} as const;
const GAP = 12;
type Panel = "output" | "eq" | "speed";
const AUDIO_BUTTON =
  "flex h-full w-[32px] shrink-0 cursor-pointer items-center justify-start border-none bg-transparent p-0 text-white opacity-80 transition-opacity duration-150 hover:opacity-100 aria-expanded:opacity-100 disabled:cursor-not-allowed disabled:opacity-40";

function placementOver(anchor: HTMLElement, root: HTMLElement): PopupPlacement {
  const button = anchor.getBoundingClientRect();
  const row = root.getBoundingClientRect();
  const left = Math.round((row.width - POPUP_WIDTH) / 2);
  const bottom = row.height + GAP;
  return {
    style: { left, bottom },
    from: {
      left: button.left - row.left - left,
      bottom: row.bottom - button.bottom - bottom,
      width: button.width,
      height: button.height,
    },
  };
}

/** the row under the transport: the volume, or where the sound is when it is not here */
export function FullscreenOutput() {
  const { t } = useTranslation();
  const near = useOutputNear();
  const output = useRemoteOutput();
  const { sound, ready } = useSound();
  const speedLocked = usePlayerStore((s) => s.roomSpeedLocked === true);
  const eqActive = isEqActive(sound.eq.on, sound.eq.gains);
  const speedActive =
    Math.abs(sound.rate - 1) > 0.001 || Math.abs(sound.pitch) > 0.001;
  const [open, setOpen] = useState<Panel | null>(null);
  const [placement, setPlacement] = useState(NO_PLACEMENT);
  const root = useRef<HTMLDivElement>(null);

  const toggle = (panel: Panel) => (event: React.MouseEvent<HTMLElement>) => {
    if (open !== panel && root.current)
      setPlacement(placementOver(event.currentTarget, root.current));
    setOpen(open === panel ? null : panel);
  };

  const available =
    open === "output"
      ? near
      : !output && ready && (open !== "speed" || !speedLocked);
  useEffect(() => {
    if (open && !available) setOpen(null);
  }, [open, available]);

  useEffect(() => {
    if (!open) return;
    const away = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(null);
    };
    document.addEventListener("mousedown", away, true);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("mousedown", away, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  return (
    <div ref={root} className="relative h-[24px] w-full">
      <AnimatePresence>
        {open && available && (
          <PlayerPopup key={open} glass placement={placement}>
            {open === "output" && <OutputPicker glass />}
            {open === "eq" && <EqualizerPicker />}
            {open === "speed" && (
              <SpeedPitchPicker onClose={() => setOpen(null)} />
            )}
          </PlayerPopup>
        )}
      </AnimatePresence>
      <AnimatePresence initial={false}>
        {output ? (
          <motion.div
            key="remote"
            {...ROW}
            className="absolute inset-0 flex justify-center"
          >
            <button
              type="button"
              aria-expanded={open === "output"}
              onClick={toggle("output")}
              className="flex h-full max-w-full cursor-pointer items-center border-none bg-transparent p-0 text-[14px] font-[500] text-accent-brand transition-opacity duration-150 hover:opacity-80"
            >
              <OutputLabel kind={output.kind} text={output.text} size={18} />
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="here"
            {...ROW}
            // as wide as the transport above, from the shuffle icon to the repeat icon
            className="absolute inset-0 mx-auto flex w-[248px] max-w-full items-center"
          >
            <button
              type="button"
              className={AUDIO_BUTTON}
              aria-label={t("player.equalizer")}
              aria-expanded={open === "eq"}
              disabled={!ready}
              onClick={toggle("eq")}
            >
              <Tuning2 size={18} weight={eqActive ? "Bold" : "Outline"} />
            </button>
            <button
              type="button"
              className={AUDIO_BUTTON}
              aria-label={t("player.speed_pitch")}
              aria-expanded={open === "speed"}
              disabled={!ready || speedLocked}
              onClick={toggle("speed")}
            >
              <PlaybackSpeed
                size={18}
                weight={speedActive ? "Bold" : "Outline"}
              />
            </button>
            <VolumePicker
              className="min-w-0 flex-1"
              size="sm"
              iconSize={22}
              iconClassName="text-white opacity-80 hover:opacity-100"
            />
            <AnimatePresence initial={false}>
              {near && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 0.8, width: 34 }}
                  exit={{ opacity: 0, width: 0 }}
                  whileHover={{ opacity: 1 }}
                  transition={FADE}
                  aria-label={t("player.output.title")}
                  title={t("player.output.title")}
                  aria-expanded={open === "output"}
                  onClick={toggle("output")}
                  className="flex h-full shrink-0 cursor-pointer items-center justify-end overflow-hidden border-none bg-transparent p-0 text-white"
                >
                  <DeviceIcon size={18} weight="Bold" className="shrink-0" />
                </motion.button>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { useTranslation } from "@/languages";
import ColorField from "@/shared/ui/ColorField";
import {
  ACCENT_COLORS,
  MONO_ACCENT,
  accentTones,
  isCustomAccent,
  type AccentColor,
} from "@/shared/preferences/accentStore";
import { useIsDarkTheme } from "@/shared/preferences/customizationStore";

const SIZE = 22;
const GAP = 10;
const RING_PAD = 4;
const RING_WIDTH = 2;
const SLIDE_MS = 200;
const HEIGHT = SIZE + RING_PAD * 2;
const PRESETS: readonly AccentColor[] = [MONO_ACCENT, ...ACCENT_COLORS];
const SLOTS = PRESETS.length + 1;
const WIDTH = SLOTS * (SIZE + GAP) - GAP + RING_PAD * 2;
const FIRST_CUSTOM = "#FF7A59";
const POPOVER_WIDTH = 216;
const WHEEL_STOPS = [
  [255, 95, 95],
  [255, 212, 95],
  [124, 255, 107],
  [95, 240, 255],
  [107, 123, 255],
  [255, 95, 225],
  [255, 95, 95],
];
const WHEEL_SLICES = 72;

const wheelColor = (turn: number) => {
  const at = turn * (WHEEL_STOPS.length - 1);
  const from = Math.min(Math.floor(at), WHEEL_STOPS.length - 2);
  const mix = at - from;
  const channels = WHEEL_STOPS[from].map((value, i) =>
    Math.round(value + (WHEEL_STOPS[from + 1][i] - value) * mix),
  );
  return `rgb(${channels.join(",")})`;
};

const WHEEL_RADIUS = SIZE / 2 - 0.3;
const WHEEL = Array.from({ length: WHEEL_SLICES }, (_, i) => {
  const point = (turn: number) => {
    const angle = turn * Math.PI * 2;
    return [Math.sin(angle) * WHEEL_RADIUS, -Math.cos(angle) * WHEEL_RADIUS];
  };
  const [x0, y0] = point(i / WHEEL_SLICES);
  const [x1, y1] = point((i + 1) / WHEEL_SLICES);
  return {
    d: `M0 0L${x0} ${y0}A${WHEEL_RADIUS} ${WHEEL_RADIUS} 0 0 1 ${x1} ${y1}Z`,
    fill: wheelColor((i + 0.5) / WHEEL_SLICES),
  };
});

const centerOf = (index: number) => RING_PAD + SIZE / 2 + index * (SIZE + GAP);

export function AccentPicker({
  value,
  onChange,
  label,
}: {
  value: AccentColor;
  onChange: (color: AccentColor) => void;
  label: string;
}) {
  const { t } = useTranslation();
  const dark = useIsDarkTheme();
  const [shown, setShown] = useState(value);
  const [canTransition, setCanTransition] = useState(false);
  const [open, setOpen] = useState(false);
  const [anchor, setAnchor] = useState<{ right: number; top: number } | null>(
    null,
  );
  const [lastCustom, setLastCustom] = useState(
    isCustomAccent(value) ? value : FIRST_CUSTOM,
  );
  const rowRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const pending = useRef<{ timer: number; commit: () => void } | null>(null);
  const custom = isCustomAccent(shown);
  const index = custom
    ? SLOTS - 1
    : Math.max(0, PRESETS.indexOf(shown as AccentColor));

  useEffect(() => {
    setShown(value);
    if (isCustomAccent(value)) setLastCustom(value);
  }, [value]);
  useEffect(() => {
    const id = requestAnimationFrame(() => setCanTransition(true));
    return () => cancelAnimationFrame(id);
  }, []);
  useEffect(
    () => () => {
      if (!pending.current) return;
      window.clearTimeout(pending.current.timer);
      pending.current.commit();
    },
    [],
  );

  useLayoutEffect(() => {
    if (!open || !rowRef.current) return;
    const rect = rowRef.current.getBoundingClientRect();
    setAnchor({
      right: Math.max(8, window.innerWidth - rect.right - RING_PAD),
      top: rect.bottom + 10,
    });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        rowRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const pick = (color: AccentColor) => {
    setOpen(false);
    setCanTransition(true);
    setShown(color);
    if (pending.current) window.clearTimeout(pending.current.timer);
    const commit = () => {
      pending.current = null;
      onChange(color);
    };
    pending.current = { timer: window.setTimeout(commit, SLIDE_MS), commit };
  };

  const pickCustom = () => {
    if (open) {
      setOpen(false);
      return;
    }
    if (!custom) pick(lastCustom);
    setOpen(true);
  };

  const wheel = (color: string) => {
    if (pending.current) {
      window.clearTimeout(pending.current.timer);
      pending.current = null;
    }
    setLastCustom(color);
    setShown(color);
    onChange(color);
  };

  return (
    <div
      ref={rowRef}
      role="radiogroup"
      aria-label={label}
      className="relative flex items-center"
      style={{ gap: GAP }}
    >
      <svg
        aria-hidden
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="pointer-events-none absolute block max-w-none"
        style={{ left: -RING_PAD, top: -RING_PAD }}
      >
        {PRESETS.map((color, i) => (
          <circle
            key={color}
            cx={centerOf(i)}
            cy={HEIGHT / 2}
            r={SIZE / 2}
            fill={accentTones(color, dark).fill}
          />
        ))}
        <g transform={`translate(${centerOf(PRESETS.length)} ${HEIGHT / 2})`}>
          {WHEEL.map((slice) => (
            <path
              key={slice.d}
              d={slice.d}
              fill={slice.fill}
              stroke={slice.fill}
              strokeWidth={0.6}
            />
          ))}
        </g>
        <circle
          className={
            canTransition
              ? "transition-[cx,stroke] duration-200 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none"
              : undefined
          }
          cx={centerOf(index)}
          cy={HEIGHT / 2}
          r={HEIGHT / 2 - RING_WIDTH / 2}
          fill="none"
          strokeWidth={RING_WIDTH}
          style={{
            cx: centerOf(index),
            stroke: accentTones(shown, dark).fill,
          }}
        />
      </svg>
      {PRESETS.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={color === shown}
          aria-label={
            color === MONO_ACCENT ? t("settings.accent.default") : color
          }
          onClick={() => pick(color)}
          className="relative shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-text-primary/40"
          style={{ width: SIZE, height: SIZE }}
        />
      ))}
      <button
        type="button"
        role="radio"
        aria-checked={custom}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={t("settings.accent.custom")}
        onClick={pickCustom}
        className="relative shrink-0 cursor-pointer rounded-full border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-text-primary/40"
        style={{ width: SIZE, height: SIZE }}
      />
      {createPortal(
        <AnimatePresence>
          {open && anchor && (
            <motion.div
              ref={popoverRef}
              role="dialog"
              aria-label={t("settings.accent.custom")}
              initial={{ opacity: 0, scale: 0.96, y: -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -4 }}
              transition={{ duration: 0.16, ease: [0.32, 0.72, 0, 1] }}
              className="fixed z-[200] rounded-[14px] border-0 bg-bg-panel p-[14px] shadow-[0_12px_32px_rgba(0,0,0,0.35)]"
              style={{
                right: anchor.right,
                top: anchor.top,
                width: POPOVER_WIDTH,
                transformOrigin: "top right",
              }}
            >
              <ColorField
                value={lastCustom}
                onChange={wheel}
                label={t("settings.accent.hue")}
              />
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}

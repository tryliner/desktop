import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { CheckLine, ColorPickerLine } from "@mingcute/react";
import { cn } from "@/shared/lib";
import { acquireEscapeGuard } from "@/shared/utils/escapeGuard";
import {
  clamp01,
  hexToHsv,
  hsvToHex,
  normalizeHex,
  type Hsv,
} from "../../lib/color";

const WIDTH = 256;
const GAP = 8;
const EDGE = 12;
const EASE = [0.22, 1, 0.36, 1] as const;
const HUE_GRADIENT =
  "linear-gradient(to right, #f00 0%, #ff0 17%, #0f0 33%, #0ff 50%, #00f 67%, #f0f 83%, #f00 100%)";

interface EyeDropperResult {
  sRGBHex: string;
}
type EyeDropperCtor = new () => { open: () => Promise<EyeDropperResult> };

function getEyeDropper(): EyeDropperCtor | null {
  if (typeof window === "undefined") return null;
  return (window as { EyeDropper?: EyeDropperCtor }).EyeDropper ?? null;
}

interface ColorPickerProps {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  value: string;
  swatches: string[];
  onChange: (hex: string) => void;
  onClose: () => void;
}

/** a filled popover with a saturation / brightness field, hue rail, hex and swatches */
export default function ColorPicker({
  open,
  anchorRef,
  value,
  swatches,
  onChange,
  onClose,
}: ColorPickerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<{
    left: number;
    top: number;
    above: boolean;
  } | null>(null);

  const measure = useCallback(() => {
    const anchor = anchorRef.current?.getBoundingClientRect();
    const height = panelRef.current?.offsetHeight ?? 320;
    if (!anchor) return;
    const roomBelow = window.innerHeight - anchor.bottom - EDGE;
    const above = roomBelow < height + GAP && anchor.top > roomBelow;
    const left = Math.min(
      Math.max(EDGE, anchor.left),
      window.innerWidth - WIDTH - EDGE,
    );
    const top = above
      ? Math.max(EDGE, anchor.top - GAP - height)
      : Math.min(anchor.bottom + GAP, window.innerHeight - height - EDGE);
    setPlace({ left, top, above });
  }, [anchorRef]);

  useLayoutEffect(() => {
    if (!open) return;
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [open, measure]);

  useEffect(() => {
    if (!open) return;
    // escape closes the picker, not the dialog behind it
    const release = acquireEscapeGuard();
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      release();
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <>
          {/* swallows the outside click so it closes the picker and nothing behind it */}
          <div
            key="catcher"
            className="fixed inset-0 z-[219]"
            onPointerDown={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onClose();
            }}
          />
          <motion.div
            key="picker"
            ref={panelRef}
            role="dialog"
            initial={{ opacity: 0, scale: 0.96, filter: "blur(4px)" }}
            animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.96, filter: "blur(4px)" }}
            transition={{ duration: 0.18, ease: EASE }}
            className="fixed z-[220] flex flex-col gap-3 rounded-item bg-bg-elevated p-3 shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
            style={{
              width: WIDTH,
              left: place?.left ?? -9999,
              top: place?.top ?? -9999,
              transformOrigin: place?.above ? "bottom left" : "top left",
            }}
          >
            <PickerBody value={value} swatches={swatches} onChange={onChange} />
          </motion.div>
        </>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}

interface PickerBodyProps {
  value: string;
  swatches: string[];
  onChange: (hex: string) => void;
}

function PickerBody({ value, swatches, onChange }: PickerBodyProps) {
  // hsv lives here so the hue survives greys and black, where hex forgets it
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const [hexText, setHexText] = useState(value);
  const lastEmitted = useRef(value);

  useEffect(() => {
    if (value.toLowerCase() === lastEmitted.current.toLowerCase()) return;
    lastEmitted.current = value;
    setHsv(hexToHsv(value));
    setHexText(value);
  }, [value]);

  const emit = (next: Hsv) => {
    setHsv(next);
    const hex = hsvToHex(next);
    lastEmitted.current = hex;
    setHexText(hex);
    onChange(hex);
  };

  const emitHex = (hex: string) => emit(hexToHsv(hex));

  const fieldDrag = useDrag((x, y) => emit({ ...hsv, s: x, v: 1 - y }));
  const hueDrag = useDrag((x) => emit({ ...hsv, h: x * 360 }));
  const current = hsvToHex(hsv);
  const EyeDropper = getEyeDropper();

  return (
    <>
      <div
        {...fieldDrag}
        className="relative h-[148px] cursor-crosshair touch-none overflow-hidden rounded-[10px]"
        style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)` }}
      >
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white to-transparent" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black to-transparent" />
        <Thumb
          color={current}
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
        />
      </div>

      <div
        {...hueDrag}
        className="relative mx-2 h-3 cursor-pointer touch-none rounded-full"
        style={{ background: HUE_GRADIENT }}
      >
        <Thumb
          color={`hsl(${hsv.h} 100% 50%)`}
          style={{ left: `${(hsv.h / 360) * 100}%`, top: "50%" }}
        />
      </div>

      <div className="flex items-center gap-2">
        <span
          className="size-8 shrink-0 rounded-control transition-colors duration-150"
          style={{ backgroundColor: current }}
        />
        <label className="flex h-8 min-w-0 flex-1 cursor-text items-center gap-1 rounded-control bg-fill px-2.5 transition-colors duration-150 hover:bg-fill-hover focus-within:bg-fill-strong">
          <span className="text-label font-[600] text-text-tertiary">#</span>
          <input
            value={hexText.replace(/^#/, "").toUpperCase()}
            maxLength={7}
            spellCheck={false}
            onChange={(event) => {
              const raw = event.target.value.replace(/^#/, "");
              setHexText(raw);
              // only a full six-digit code moves the colour while typing
              const hex = raw.length === 6 ? normalizeHex(raw) : null;
              if (hex) emitHex(hex);
            }}
            onBlur={() => {
              const hex = normalizeHex(hexText);
              if (hex) emitHex(hex);
              else setHexText(current);
            }}
            className="w-full min-w-0 border-0 bg-transparent p-0 font-mono text-label font-[600] tracking-[0.04em] text-text-primary outline-none"
          />
        </label>
        {EyeDropper ? (
          <button
            type="button"
            aria-label="Eyedropper"
            title="Eyedropper"
            onClick={() => {
              new EyeDropper()
                .open()
                .then((result) => emitHex(result.sRGBHex))
                .catch(() => {});
            }}
            className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-fill text-text-secondary transition-colors duration-150 hover:bg-fill-hover hover:text-text-primary active:bg-fill-strong"
          >
            <ColorPickerLine size={16} />
          </button>
        ) : null}
      </div>

      <div className="grid grid-cols-8 gap-1.5">
        {swatches.map((swatch) => {
          const active = swatch.toLowerCase() === current.toLowerCase();
          return (
            <button
              key={swatch}
              type="button"
              aria-label={swatch}
              title={swatch.toUpperCase()}
              onClick={() => emitHex(swatch)}
              className="relative flex aspect-square cursor-pointer items-center justify-center rounded-full border-0 p-0 transition-[filter,opacity] duration-150 hover:brightness-110 active:opacity-80"
              style={{ backgroundColor: swatch }}
            >
              <AnimatePresence>
                {active ? (
                  <motion.span
                    initial={{ scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    exit={{ scale: 0, opacity: 0 }}
                    transition={{ duration: 0.15, ease: EASE }}
                    className="flex text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]"
                  >
                    <CheckLine size={12} />
                  </motion.span>
                ) : null}
              </AnimatePresence>
            </button>
          );
        })}
      </div>
    </>
  );
}

function Thumb({
  color,
  style,
}: {
  color: string;
  style: React.CSSProperties;
}) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute size-4 -translate-x-1/2 -translate-y-1/2 rounded-full",
        "shadow-[0_0_0_2.5px_#fff,0_2px_8px_rgba(0,0,0,0.45)]",
      )}
      style={{ ...style, backgroundColor: color }}
    />
  );
}

/** pointer drag over an element, reported as 0-1 coordinates inside it */
function useDrag(onMove: (x: number, y: number) => void) {
  const move = useRef(onMove);
  move.current = onMove;

  const report = (event: ReactPointerEvent<HTMLElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    move.current(
      clamp01((event.clientX - rect.left) / rect.width),
      clamp01((event.clientY - rect.top) / rect.height),
    );
  };

  return {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => {
      event.currentTarget.setPointerCapture(event.pointerId);
      report(event);
    },
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) report(event);
    },
  };
}

import { useCallback, useEffect, useRef, useState } from "react";
import { hexToHsv, hsvToHex, type Hsv } from "@/shared/lib/hsvColor";

const KNOB = 18;
const HUES =
  "linear-gradient(90deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)";
const FADE = "linear-gradient(180deg, rgba(255,255,255,0), #ffffff)";
const KNOB_SHADOW = "0 0 0 3px #ffffff, 0 2px 6px rgba(0, 0, 0, 0.45)";

export interface ColorFieldProps {
  value: string;
  onChange: (hex: string) => void;
  label: string;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export default function ColorField({
  value,
  onChange,
  label,
}: ColorFieldProps) {
  const [hsv, setHsv] = useState<Hsv>(() => hexToHsv(value));
  const fieldRef = useRef<HTMLDivElement>(null);
  const hsvRef = useRef(hsv);
  hsvRef.current = hsv;

  useEffect(() => {
    if (hsvToHex(hsvRef.current) !== value.toUpperCase()) {
      setHsv(hexToHsv(value));
    }
  }, [value]);

  const commit = useCallback(
    (next: Hsv) => {
      setHsv(next);
      onChange(hsvToHex(next));
    },
    [onChange],
  );

  const fromPointer = (event: React.PointerEvent) => {
    const rect = fieldRef.current?.getBoundingClientRect();
    if (!rect) return;
    commit({
      h: clamp((event.clientX - rect.left) / rect.width) * 360,
      s: 1 - clamp((event.clientY - rect.top) / rect.height),
      v: 1,
    });
  };

  const keys = (event: React.KeyboardEvent) => {
    const { h, s } = hsvRef.current;
    const hStep = event.shiftKey ? 20 : 6;
    const sStep = event.shiftKey ? 0.1 : 0.02;
    if (event.key === "ArrowLeft")
      commit({ h: (h + 360 - hStep) % 360, s, v: 1 });
    else if (event.key === "ArrowRight")
      commit({ h: (h + hStep) % 360, s, v: 1 });
    else if (event.key === "ArrowUp") commit({ h, s: clamp(s + sStep), v: 1 });
    else if (event.key === "ArrowDown")
      commit({ h, s: clamp(s - sStep), v: 1 });
    else return;
    event.preventDefault();
  };

  const current = hsvToHex(hsv);

  return (
    <div className="select-none">
      <div
        ref={fieldRef}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          fromPointer(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId))
            fromPointer(event);
        }}
        className="relative h-[116px] w-full cursor-crosshair touch-none rounded-[10px]"
        style={{ background: `${FADE}, ${HUES}` }}
      >
        <div
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={360}
          aria-valuenow={Math.round(hsv.h)}
          aria-valuetext={current}
          onKeyDown={keys}
          className="absolute rounded-full outline-none focus-visible:ring-2 focus-visible:ring-text-primary/50"
          style={{
            width: KNOB,
            height: KNOB,
            left: `calc(${(hsv.h / 360) * 100}% - ${KNOB / 2}px)`,
            top: `calc(${(1 - hsv.s) * 100}% - ${KNOB / 2}px)`,
            background: current,
            boxShadow: KNOB_SHADOW,
          }}
        />
      </div>
    </div>
  );
}

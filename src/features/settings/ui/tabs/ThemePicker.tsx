import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib";

export type ThemeMode = "system" | "light" | "dark";

interface Palette {
  window: string;
  panel: string;
  item: string;
  dot: string;
  lead: string;
}

// fixed palettes, so a preview shows its own theme whatever the app is in now;
// the picked card gets the contrastier set
const PALETTES: Record<"light" | "dark", { idle: Palette; picked: Palette }> = {
  dark: {
    idle: {
      window: "#0f0f10",
      panel: "#171718",
      item: "#252527",
      dot: "#2c2c2f",
      lead: "#5a5a5e",
    },
    picked: {
      window: "#0b0b0c",
      panel: "#1a1a1b",
      item: "#36363a",
      dot: "#404044",
      lead: "#ededef",
    },
  },
  light: {
    idle: {
      window: "#f4f4f5",
      panel: "#ffffff",
      item: "#ececee",
      dot: "#e0e0e3",
      lead: "#c2c2c7",
    },
    picked: {
      window: "#eeeef0",
      panel: "#ffffff",
      item: "#dcdce0",
      dot: "#cfcfd4",
      lead: "#3f3f46",
    },
  },
};

const fade = "transition-colors duration-200";

// liner's window, roughly: the narrow sidebar (logo and nav), the page panel
// and the mini player along its bottom
function WindowMockup({ dark, picked }: { dark: boolean; picked: boolean }) {
  const c = PALETTES[dark ? "dark" : "light"][picked ? "picked" : "idle"];
  return (
    <span
      aria-hidden
      className={cn("absolute inset-0 flex gap-[5px] p-[5px]", fade)}
      style={{ background: c.window }}
    >
      <span className="flex w-[9%] flex-col items-center gap-[8px] py-[6px]">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn("size-[7px] rounded-full", fade)}
            style={{ background: i === 0 ? c.lead : c.dot }}
          />
        ))}
        <span
          className={cn("mt-auto size-[7px] rounded-full", fade)}
          style={{ background: c.dot }}
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-[5px]">
        <span
          className={cn(
            "flex flex-1 flex-col gap-[7px] rounded-[7px] p-[8px]",
            fade,
          )}
          style={{ background: c.panel }}
        >
          <span
            className={cn("h-[7px] w-[40%] shrink-0 rounded-full", fade)}
            style={{ background: picked ? c.lead : c.dot }}
          />
          <span className="grid flex-1 grid-cols-3 gap-[6px]">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                className={cn("rounded-[5px]", fade)}
                style={{ background: c.item }}
              />
            ))}
          </span>
        </span>
        <span
          className={cn(
            "flex h-[20px] shrink-0 items-center gap-[6px] rounded-[6px] px-[5px]",
            fade,
          )}
          style={{ background: c.panel }}
        >
          <span
            className={cn("size-[11px] rounded-[3px]", fade)}
            style={{ background: c.item }}
          />
          <span
            className={cn("h-[5px] flex-1 rounded-full", fade)}
            style={{ background: c.dot }}
          />
        </span>
      </span>
    </span>
  );
}

// light on the left, dark on the right. The cut sits on a whole pixel: a 50%
// clip landed between pixels and left a light seam down the dark half
function SystemPreview({ picked }: { picked: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setWidth(el.getBoundingClientRect().width);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const cut = Math.round(width / 2);
  return (
    <span ref={ref} className="absolute inset-0">
      <span
        className="absolute inset-y-0 left-0 overflow-hidden"
        style={{ width: cut }}
      >
        <span className="absolute inset-y-0 left-0" style={{ width }}>
          <WindowMockup dark={false} picked={picked} />
        </span>
      </span>
      <span
        className="absolute inset-y-0 right-0 overflow-hidden"
        style={{ left: cut }}
      >
        <span className="absolute inset-y-0" style={{ left: -cut, width }}>
          <WindowMockup dark picked={picked} />
        </span>
      </span>
    </span>
  );
}

function ThemePreview({ mode, picked }: { mode: ThemeMode; picked: boolean }) {
  if (mode === "system") return <SystemPreview picked={picked} />;
  return <WindowMockup dark={mode === "dark"} picked={picked} />;
}

export function ThemePicker({
  value,
  options,
  onChange,
  label,
}: {
  value: ThemeMode;
  options: readonly { value: ThemeMode; label: string }[];
  onChange: (mode: ThemeMode) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="grid grid-cols-3 gap-[14px]"
    >
      {options.map((option) => {
        const picked = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={picked}
            onClick={() => onChange(option.value)}
            className="group flex cursor-pointer flex-col gap-[10px] border-0 bg-transparent p-0 text-left outline-none"
          >
            {/* the thick see-through frame around the window */}
            <span
              className={cn(
                "block w-full rounded-[16px] p-[6px] transition-colors duration-200 group-focus-visible:ring-2 group-focus-visible:ring-text-primary/40",
                picked
                  ? "bg-text-primary/[0.11]"
                  : "bg-text-primary/[0.05] group-hover:bg-text-primary/[0.08]",
              )}
            >
              <span className="relative block aspect-[16/9] w-full overflow-hidden rounded-[10px]">
                <ThemePreview mode={option.value} picked={picked} />
              </span>
            </span>
            <span
              className={cn(
                "pl-[4px] text-[13px] transition-colors duration-200",
                picked
                  ? "font-[600] text-text-primary"
                  : "font-[500] text-text-tertiary group-hover:text-text-secondary",
              )}
            >
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib";

interface Pill {
  left: number;
  width: number;
}

export function SheetSegmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  const buttons = useRef(new Map<T, HTMLButtonElement>());
  const [pill, setPill] = useState<Pill | null>(null);
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const active = buttons.current.get(value);
    if (!active) return;
    setPill({ left: active.offsetLeft, width: active.offsetWidth });
  }, [value, options]);

  useLayoutEffect(() => {
    if (!pill || ready) return;
    const frame = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(frame);
  }, [pill, ready]);

  return (
    <div className="relative inline-flex h-[32px] w-fit shrink-0 items-center rounded-[10px] bg-white/[0.07] p-[3px]">
      {pill ? (
        <span
          aria-hidden
          className="absolute top-[3px] bottom-[3px] rounded-[8px] bg-white/[0.14] shadow-[0_1px_2px_rgb(0_0_0/0.25)]"
          style={{
            left: pill.left,
            width: pill.width,
            transition: ready
              ? "left 320ms cubic-bezier(0.22, 1, 0.36, 1), width 320ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "none",
          }}
        />
      ) : null}
      {options.map((option) => (
        <button
          key={option.value}
          ref={(element) => {
            if (element) buttons.current.set(option.value, element);
            else buttons.current.delete(option.value);
          }}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn(
            "relative inline-flex h-full cursor-pointer items-center rounded-[8px] border-0 bg-transparent px-[11px] text-[12px] font-[560] whitespace-nowrap transition-colors duration-200",
            option.value === value
              ? "text-text-primary"
              : "text-text-tertiary hover:text-text-secondary",
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

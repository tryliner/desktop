import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

const KEY_STEPS: Record<string, number> = {
  ArrowRight: 1,
  ArrowUp: 1,
  ArrowLeft: -1,
  ArrowDown: -1,
};

export function CrossfadeSlider({
  value,
  min,
  max,
  onChange,
  formatValue,
  ariaLabel,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  formatValue: (value: number) => string;
  ariaLabel: string;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragValue, setDragValue] = useState<number | null>(null);
  const shown = dragValue ?? value;
  const percent = ((shown - min) / (max - min)) * 100;
  const settle = (next: number) =>
    onChange(Math.min(max, Math.max(min, Math.round(next))));

  const valueAt = (clientX: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return value;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return min + ratio * (max - min);
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const next = valueAt(event.clientX);
    setDragValue(next);
    settle(next);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (dragValue === null) return;
    const next = valueAt(event.clientX);
    setDragValue(next);
    settle(next);
  };

  const onPointerUp = () => setDragValue(null);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta = KEY_STEPS[event.key] ?? 0;
    if (!delta) return;
    event.preventDefault();
    settle(value + delta);
  };

  const motion = dragValue === null ? "duration-150 ease-out" : "duration-0";

  return (
    <div className="flex h-[28px] items-center gap-[12px] select-none">
      <div
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={formatValue(value)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="group relative flex h-full flex-1 cursor-pointer items-center outline-none touch-none"
      >
        <div
          ref={trackRef}
          className="relative h-[6px] w-full rounded-full bg-fill-strong"
        >
          <div
            className={`absolute inset-y-0 left-0 rounded-full bg-text-primary transition-[width] ${motion}`}
            style={{ width: `${percent}%` }}
          />
          <div
            className={`absolute top-1/2 h-[14px] w-[14px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white ring-2 ring-text-primary dark:bg-btn-primary-text transition-[left,transform] ${motion} group-active:scale-110 group-focus-visible:ring-4`}
            style={{ left: `${percent}%` }}
          />
        </div>
      </div>
      <span className="w-[42px] shrink-0 text-right text-caption font-[500] tabular-nums text-text-tertiary">
        {formatValue(Math.round(shown))}
      </span>
    </div>
  );
}

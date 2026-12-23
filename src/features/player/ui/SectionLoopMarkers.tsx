import { useRef, useState } from "react";
import { MIN_SECTION_MS, useSectionLoopStore } from "../store/sectionLoopStore";

type Edge = "start" | "end";

export function SectionLoopMarkers({ durationMs }: { durationMs: number }) {
  const section = useSectionLoopStore((state) => state.section);
  const rootRef = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ edge: Edge; ms: number } | null>(null);

  if (!section || durationMs <= 0) return null;

  const startMs = drag?.edge === "start" ? drag.ms : section.startMs;
  const endMs = drag?.edge === "end" ? drag.ms : section.endMs;
  const percent = (ms: number) => `${Math.min(100, (ms / durationMs) * 100)}%`;

  const positionAt = (edge: Edge, clientX: number): number => {
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) {
      return edge === "start" ? section.startMs : (section.endMs ?? durationMs);
    }
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const ms = Math.round(ratio * durationMs);
    return edge === "start"
      ? Math.max(0, Math.min(ms, (section.endMs ?? Infinity) - MIN_SECTION_MS))
      : Math.max(ms, section.startMs + MIN_SECTION_MS);
  };

  const marker = (edge: Edge, ms: number) => (
    <div
      data-loop-marker={edge}
      className="pointer-events-auto absolute inset-y-0 flex w-[11px] -translate-x-1/2 cursor-ew-resize touch-none items-center justify-center"
      style={{ left: percent(ms) }}
      onPointerDown={(event) => {
        event.stopPropagation();
        event.preventDefault();
        event.currentTarget.setPointerCapture?.(event.pointerId);
        setDrag({ edge, ms });
      }}
      onPointerMove={(event) => {
        if (drag) setDrag({ edge, ms: positionAt(edge, event.clientX) });
      }}
      onPointerUp={(event) => {
        if (!drag) return;
        const store = useSectionLoopStore.getState();
        const target = positionAt(edge, event.clientX);
        if (edge === "start") store.moveStart(target);
        else store.moveEnd(target);
        setDrag(null);
      }}
      onPointerCancel={() => setDrag(null)}
    >
      <span className="h-[12px] w-[3px] rounded-full bg-text-primary shadow-sm" />
    </div>
  );

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0"
    >
      {endMs !== null && (
        <span
          className="absolute top-1/2 h-[4px] -translate-y-1/2 bg-text-primary/35"
          style={{
            left: percent(startMs),
            right: `calc(100% - ${percent(endMs)})`,
          }}
        />
      )}
      {marker("start", startMs)}
      {endMs !== null && marker("end", endMs)}
    </div>
  );
}

import { useEffect, useMemo, useRef } from "react";
import { Music2Line } from "@mingcute/react";
import {
  formatLrcTime,
  type TapEvent,
  type TapPosition,
  type TapSyncMode,
} from "@/features/lyrics";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";

interface LineView {
  start: number | null;
  wordStamps: number[];
  pausesAfter: number[];
}

function buildLineViews(
  lines: string[][],
  mode: TapSyncMode,
  events: TapEvent[],
): LineView[] {
  const views: LineView[] = lines.map(() => ({
    start: null,
    wordStamps: [],
    pausesAfter: [],
  }));
  let line = 0;
  let word = 0;
  let lastLine = -1;
  for (const event of events) {
    if (event.kind === "pause") {
      if (lastLine >= 0) views[lastLine].pausesAfter.push(event.ms);
      continue;
    }
    if (line >= lines.length) break;
    const view = views[line];
    if (view.start === null) view.start = event.ms;
    view.wordStamps.push(event.ms);
    lastLine = line;
    word += 1;
    if (mode === "line" || word >= lines[line].length) {
      line += 1;
      word = 0;
    }
  }
  return views;
}

interface TapSyncLinesProps {
  lines: string[][];
  mode: TapSyncMode;
  events: TapEvent[];
  next: TapPosition | null;
}

export function TapSyncLines({ lines, mode, events, next }: TapSyncLinesProps) {
  const { t } = useTranslation();
  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);
  const views = useMemo(
    () => buildLineViews(lines, mode, events),
    [lines, mode, events],
  );

  useEffect(() => {
    const index = next ? next.line : lines.length - 1;
    lineRefs.current[index]?.scrollIntoView({ block: "nearest" });
  }, [next, lines.length]);

  return (
    <div className="flex h-[220px] flex-col gap-[2px] overflow-y-auto rounded-item bg-fill p-[6px]">
      {lines.map((words, li) => {
        const view = views[li];
        const isCurrent = next?.line === li;
        return (
          <div
            key={li}
            ref={(el) => {
              lineRefs.current[li] = el;
            }}
          >
            <div
              className={cn(
                "flex items-baseline gap-[8px] rounded-control px-[6px] py-[3px]",
                isCurrent && "bg-fill-hover",
              )}
            >
              <span className="w-[54px] shrink-0 font-mono text-[10px] text-text-tertiary">
                {view.start !== null ? formatLrcTime(view.start) : ""}
              </span>
              <span className="text-caption leading-[1.5]">
                {words.map((w, wi) => {
                  const done =
                    mode === "line"
                      ? view.start !== null
                      : wi < view.wordStamps.length;
                  const isNext =
                    isCurrent && (mode === "line" || next?.word === wi);
                  return (
                    <span
                      key={wi}
                      className={cn(
                        isNext
                          ? "font-[600] text-text-primary underline underline-offset-4"
                          : done
                            ? "text-text-primary"
                            : "text-text-tertiary",
                      )}
                    >
                      {w}{" "}
                    </span>
                  );
                })}
              </span>
            </div>
            {view.pausesAfter.map((ms, pi) => (
              <div
                key={pi}
                className="flex items-center gap-[8px] px-[6px] py-[2px] text-text-tertiary"
              >
                <span className="w-[54px] shrink-0 font-mono text-[10px]">
                  {formatLrcTime(ms)}
                </span>
                <Music2Line size={12} />
                <span className="text-caption italic">
                  {t("player.tap_sync.pause")}
                </span>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

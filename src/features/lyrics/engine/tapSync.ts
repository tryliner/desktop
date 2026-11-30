export type TapSyncMode = "line" | "word";

export type TapEvent =
  { kind: "unit"; ms: number } | { kind: "pause"; ms: number };

export interface TapPosition {
  line: number;
  word: number;
}

const LRC_TAG =
  /\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]|<\d{1,3}:\d{2}(?:[.:]\d{1,3})?>/g;
const LRC_META = /^\s*\[[a-z]+:.*\]\s*$/i;

export function splitTapLines(text: string): string[][] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .filter((line) => !LRC_META.test(line))
    .map((line) => line.replace(LRC_TAG, "").trim())
    .filter(Boolean)
    .map((line) => line.split(/\s+/));
}

export function tapUnitCount(lines: string[][], mode: TapSyncMode): number {
  if (mode === "line") return lines.length;
  return lines.reduce((sum, words) => sum + words.length, 0);
}

export function nextTapPosition(
  lines: string[][],
  mode: TapSyncMode,
  events: TapEvent[],
): TapPosition | null {
  let remaining = events.filter((e) => e.kind === "unit").length;
  for (let line = 0; line < lines.length; line++) {
    const units = mode === "line" ? 1 : lines[line].length;
    if (remaining < units) return { line, word: remaining };
    remaining -= units;
  }
  return null;
}

export function addTapEvent(events: TapEvent[], event: TapEvent): TapEvent[] {
  const last = events[events.length - 1];
  const ms = Math.max(Math.round(event.ms), last ? last.ms : 0);
  if (event.kind === "pause" && (!last || last.kind === "pause")) {
    return events;
  }
  return [...events, { ...event, ms }];
}

export function formatLrcTime(ms: number): string {
  const total = Math.max(0, Math.round(ms / 10));
  const centis = total % 100;
  const seconds = Math.floor(total / 100) % 60;
  const minutes = Math.floor(total / 6000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(minutes)}:${pad(seconds)}.${pad(centis)}`;
}

export function buildTapLrc(
  lines: string[][],
  mode: TapSyncMode,
  events: TapEvent[],
): string {
  const out: string[] = [];
  let line = 0;
  let word = 0;
  let current: { start: number; parts: string[] } | null = null;

  const flush = (endMs: number | null) => {
    if (!current) return;
    if (mode === "word" && endMs !== null) {
      current.parts.push(`<${formatLrcTime(endMs)}>`);
    }
    out.push(`[${formatLrcTime(current.start)}]${current.parts.join(" ")}`);
    current = null;
  };

  for (const event of events) {
    if (event.kind === "pause") {
      flush(event.ms);
      out.push(`[${formatLrcTime(event.ms)}]`);
      continue;
    }
    if (line >= lines.length) break;

    if (mode === "line") {
      flush(event.ms);
      current = { start: event.ms, parts: [lines[line].join(" ")] };
      line += 1;
      continue;
    }

    if (word === 0) {
      flush(event.ms);
      current = { start: event.ms, parts: [] };
    }
    current!.parts.push(`<${formatLrcTime(event.ms)}>${lines[line][word]}`);
    word += 1;
    if (word >= lines[line].length) {
      line += 1;
      word = 0;
    }
  }
  flush(null);
  return out.join("\n");
}

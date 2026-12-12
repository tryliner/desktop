import { detectParser, type Lyric, type LyricPart } from "@braccato/parsers";

export interface WordData {
  timeMs: number;
  endMs: number;
  text: string;
  isBackground?: boolean;
}

export interface SyncedLine {
  timeMs: number;
  durationMs?: number;
  text: string;
  isInstrumental?: boolean;
  words?: WordData[];
}

export interface ParsedLyrics {
  braccatoLyrics: Lyric[];
  syncedLines: SyncedLine[];
  plainLyrics: string | null;
}

/** a Musixmatch richsync line: start/end in seconds, `l` its word tokens */
interface RichsyncLine {
  ts?: unknown;
  te?: unknown;
  l?: unknown;
}

/** a richsync token: `c` the text, `o` its offset in seconds */
interface RichsyncWord {
  c?: unknown;
  o?: unknown;
}

function tryParseRichsync(raw: string): Lyric[] | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("[")) return null;
  try {
    const lines: unknown = JSON.parse(trimmed);
    if (
      !Array.isArray(lines) ||
      lines.length === 0 ||
      typeof (lines[0] as RichsyncLine | null)?.ts !== "number"
    ) {
      return null;
    }
    return (lines as RichsyncLine[]).map((line): Lyric => {
      const startMs = Math.round(Number(line.ts) * 1000);
      const endMs = Math.round(Number(line.te) * 1000);
      const durationMs = Math.max(0, endMs - startMs);
      const wordsArray: (RichsyncWord | null)[] = Array.isArray(line.l)
        ? line.l
        : [];

      // Musixmatch richsync emits spaces as standalone tokens { c: " ", o: ... }.
      // Merge whitespace tokens into preceding word so words carry their natural trailing space.
      const mergedWords: { c: string; o?: number }[] = [];
      for (const w of wordsArray) {
        if (!w || typeof w.c !== "string") continue;
        const offset = typeof w.o === "number" ? w.o : undefined;
        if (w.c.trim().length === 0) {
          if (mergedWords.length > 0) {
            mergedWords[mergedWords.length - 1] = {
              ...mergedWords[mergedWords.length - 1],
              c: mergedWords[mergedWords.length - 1].c + w.c,
            };
          }
        } else {
          mergedWords.push({ c: w.c, o: offset });
        }
      }

      const text = mergedWords.map((w) => w.c).join("");

      const parts: LyricPart[] = mergedWords.map((w, i, arr): LyricPart => {
        const rawOffsetMs = Math.round((w.o ?? 0) * 1000);
        const wordStart =
          rawOffsetMs >= startMs ? rawOffsetMs : startMs + rawOffsetMs;
        const nextRaw = arr[i + 1]?.o;
        const nextWordStart =
          nextRaw !== undefined
            ? Math.round((nextRaw ?? 0) * 1000) >= startMs
              ? Math.round((nextRaw ?? 0) * 1000)
              : startMs + Math.round((nextRaw ?? 0) * 1000)
            : endMs;
        return {
          startTimeMs: wordStart,
          durationMs: Math.max(0, nextWordStart - wordStart),
          words: w.c,
        };
      });

      return {
        startTimeMs: startMs,
        durationMs,
        words: text,
        parts: parts.length > 0 ? parts : undefined,
      };
    });
  } catch {
    return null;
  }
}

/** a Musixmatch subtitle line: its text and start time (`time.total`, seconds) */
interface MxmSubtitleLine {
  text?: unknown;
  time?: { total?: unknown } | null;
}

function tryParseMxmSubtitles(raw: string): Lyric[] | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith("[")) return null;
  try {
    const lines: unknown = JSON.parse(trimmed);
    if (
      !Array.isArray(lines) ||
      lines.length === 0 ||
      typeof (lines[0] as MxmSubtitleLine | null)?.time?.total !== "number"
    ) {
      return null;
    }
    return (lines as (MxmSubtitleLine | null)[])
      .map((line): Lyric | null => {
        const text = typeof line?.text === "string" ? line.text.trim() : "";
        if (!text) return null;
        const startMs = Math.round(Number(line?.time?.total ?? 0) * 1000);
        return {
          startTimeMs: startMs,
          durationMs: 0,
          words: text,
        };
      })
      .filter((l): l is Lyric => Boolean(l));
  } catch {
    return null;
  }
}

const TTML_ROOT = /<tt\b[^>]*>/i;
const TTML_BODY = /<body\b[^>]*>([\s\S]*)<\/body>/i;
const TTML_PARAGRAPH = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

function decodeXmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, entity) => {
    const lower = String(entity).toLowerCase();
    if (lower.startsWith("#x")) {
      return String.fromCodePoint(parseInt(lower.slice(2), 16));
    }
    if (lower.startsWith("#")) {
      return String.fromCodePoint(parseInt(lower.slice(1), 10));
    }
    return NAMED_ENTITIES[lower] ?? match;
  });
}

function tryParseUntimedTtml(raw: string): Lyric[] | null {
  if (!TTML_ROOT.test(raw)) return null;
  const body = TTML_BODY.exec(raw)?.[1] ?? raw;
  const lines: Lyric[] = [];
  for (const match of body.matchAll(TTML_PARAGRAPH)) {
    const paragraph = match[1]
      .replace(/\s+/g, " ")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]*>/g, "");
    for (const line of decodeXmlEntities(paragraph).split("\n")) {
      const text = line.trim();
      if (text) lines.push({ startTimeMs: 0, durationMs: 0, words: text });
    }
  }
  return lines.length > 0 ? lines : null;
}

export function parseRawLyrics(
  raw: string,
  _format?: string,
  songDurationMs?: number,
): ParsedLyrics {
  if (!raw || !raw.trim()) {
    return { braccatoLyrics: [], syncedLines: [], plainLyrics: null };
  }

  const trimmed = raw.trim();

  try {
    const richsyncLyrics = tryParseRichsync(trimmed);
    const mxmSubtitles = richsyncLyrics ? null : tryParseMxmSubtitles(trimmed);
    const detectedLyrics: Lyric[] =
      richsyncLyrics ??
      mxmSubtitles ??
      detectParser(trimmed).parse(trimmed, songDurationMs);
    const braccatoLyrics: Lyric[] =
      detectedLyrics && detectedLyrics.length > 0
        ? detectedLyrics
        : (tryParseUntimedTtml(trimmed) ?? []);

    if (!braccatoLyrics || braccatoLyrics.length === 0) {
      return {
        braccatoLyrics: [],
        syncedLines: [],
        plainLyrics: trimmed || null,
      };
    }

    const syncedLines: SyncedLine[] = braccatoLyrics.map((line) => ({
      timeMs: line.startTimeMs,
      durationMs: line.durationMs,
      text: line.words,
      isInstrumental: Boolean(line.isInstrumental),
      words: line.parts?.map((p) => ({
        timeMs: p.startTimeMs,
        endMs: p.startTimeMs + p.durationMs,
        text: p.words,
        isBackground: p.isBackground,
      })),
    }));

    const plainLyrics = braccatoLyrics
      .map((l) => l.words)
      .join("\n")
      .trim();

    return {
      braccatoLyrics,
      syncedLines,
      plainLyrics: plainLyrics || null,
    };
  } catch {
    return {
      braccatoLyrics: [],
      syncedLines: [],
      plainLyrics: trimmed || null,
    };
  }
}

export function applyLyricsOffset(
  parsed: {
    braccatoLyrics: Lyric[];
    syncedLines: SyncedLine[];
  },
  offsetMs: number,
): {
  braccatoLyrics: Lyric[];
  syncedLines: SyncedLine[];
} {
  if (!offsetMs) {
    return parsed;
  }

  const braccatoLyrics: Lyric[] = parsed.braccatoLyrics.map((line) => {
    const startTimeMs = Math.max(0, line.startTimeMs + offsetMs);
    const parts = line.parts?.map((part) => ({
      ...part,
      startTimeMs: Math.max(0, part.startTimeMs + offsetMs),
    }));
    const timedRomanization = line.timedRomanization?.map((part) => ({
      ...part,
      startTimeMs: Math.max(0, part.startTimeMs + offsetMs),
    }));
    return {
      ...line,
      startTimeMs,
      ...(parts ? { parts } : {}),
      ...(timedRomanization ? { timedRomanization } : {}),
    };
  });

  const syncedLines = parsed.syncedLines.map((line) => {
    const timeMs = Math.max(0, line.timeMs + offsetMs);
    const words = line.words?.map((word) => ({
      ...word,
      timeMs: Math.max(0, word.timeMs + offsetMs),
      endMs: Math.max(0, word.endMs + offsetMs),
    }));
    return {
      ...line,
      timeMs,
      ...(words ? { words } : {}),
    };
  });

  return { braccatoLyrics, syncedLines };
}

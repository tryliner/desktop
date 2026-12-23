import type {
  OverlayLyricLine,
  OverlayLyricWord,
  OverlayLyrics,
} from "@/shared/contracts/overlay";

/** the parts of a parsed synced line the overlay reads (see lyrics/engine/lyricsParser) */
interface SourceLine {
  timeMs: number;
  text: string;
  isInstrumental?: boolean;
  words?: {
    timeMs: number;
    endMs: number;
    text: string;
    isBackground?: boolean;
  }[];
}

/**
 * The track's synced lyrics, cut down for the overlay: line starts and text, and the word
 * timings when every timed line has them. Null for plain (untimed) lyrics or none at all, so the
 * overlay shows its lyrics tray only for line- or word-level sync.
 */
export function toOverlayLyrics(
  trackId: string,
  lines: readonly SourceLine[],
): OverlayLyrics | null {
  const timed = lines.filter((line) => Number.isFinite(line.timeMs));
  // untimed lyrics parse to lines that all start at 0
  if (timed.length === 0 || !timed.some((line) => line.timeMs > 0)) return null;

  const out: OverlayLyricLine[] = timed.map((line) => {
    // the text stays as given: word timings are often per syllable, and only the spaces in
    // the text tell a word's end from a syllable's ("beau" "ti" "ful " "day"); a blank token
    // is a space and joins the word before it
    const words: OverlayLyricWord[] = [];
    for (const word of line.words ?? []) {
      if (word.isBackground) continue;
      if (word.text.trim().length === 0) {
        const last = words[words.length - 1];
        if (last && !/\s$/.test(last.text)) last.text += " ";
        continue;
      }
      words.push({ t: word.timeMs, e: word.endMs, text: word.text });
    }
    return {
      t: line.timeMs,
      text: line.isInstrumental ? "" : line.text.trim(),
      ...(words.length > 0 ? { words } : {}),
    };
  });
  const withText = out.filter((line) => line.text.length > 0);
  const wordLevel =
    withText.length > 0 &&
    withText.every((line) => (line.words?.length ?? 0) > 0);
  return { trackId, wordLevel, lines: out };
}

/**
 * Which word each timed piece belongs to, by index: pieces are often syllables, and a word ends
 * only where the text has a space (at the end of a piece or the start of the next one), so
 * "beau" "ti" "ful " "day" are words 0 0 0 1.
 */
export function wordGroups(pieces: readonly { text: string }[]): number[] {
  const groups: number[] = [];
  let group = 0;
  pieces.forEach((piece, index) => {
    const previous = pieces[index - 1];
    if (previous && (/\s$/.test(previous.text) || /^\s/.test(piece.text)))
      group += 1;
    groups.push(group);
  });
  return groups;
}

export function keepLyrics(
  before: OverlayLyrics | null | undefined,
  next: OverlayLyrics | null | undefined,
): OverlayLyrics | null | undefined {
  return before && next && JSON.stringify(before) === JSON.stringify(next)
    ? before
    : next;
}

export interface LyricCursor {
  /** the line being sung, -1 before the first */
  line: number;
  /** the word being sung in it (word-level only), -1 before its first word */
  word: number;
}

const NOWHERE: LyricCursor = { line: -1, word: -1 };

/** where `positionMs` falls in the lyrics: the last line (and word) that has started */
export function lyricCursor(
  lyrics: OverlayLyrics | null,
  positionMs: number,
): LyricCursor {
  if (!lyrics) return NOWHERE;
  const line = lastStarted(lyrics.lines, positionMs);
  if (line < 0) return NOWHERE;
  const words = lyrics.wordLevel ? lyrics.lines[line]!.words : undefined;
  return { line, word: words ? lastStarted(words, positionMs) : -1 };
}

export function sameCursor(a: LyricCursor, b: LyricCursor): boolean {
  return a.line === b.line && a.word === b.word;
}

// binary search over start times (sorted as the parser gives them)
function lastStarted(
  items: readonly { t: number }[],
  positionMs: number,
): number {
  let lo = 0;
  let hi = items.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (items[mid]!.t <= positionMs) {
      found = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return found;
}

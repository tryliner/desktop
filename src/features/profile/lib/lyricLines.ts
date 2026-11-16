import { parseRawLyrics } from "@/features/lyrics";

/** the longest line a profile may quote, as the api allows */
export const MAX_QUOTED_LINE_LENGTH = 200;

/**
 * The lines a lyric quote can pick from one lyrics text: every sung line once, in order, without
 * the instrumental breaks, blank lines or lines longer than the api accepts. Synced formats are
 * read through the player's parser; plain text is split by line.
 */
export function lyricLines(
  content: string,
  format?: string,
  durationMs?: number,
): string[] {
  const parsed = parseRawLyrics(content, format, durationMs);
  const raw =
    parsed.syncedLines.length > 0
      ? parsed.syncedLines
          .filter((line) => !line.isInstrumental)
          .map((line) => line.text)
      : (parsed.plainLyrics ?? "").split(/\r?\n/);
  const seen = new Set<string>();
  const lines: string[] = [];
  for (const text of raw) {
    const line = text.replace(/\s+/g, " ").trim();
    const key = line.toLowerCase();
    if (!line || !/[\p{L}\p{N}]/u.test(line) || seen.has(key)) continue;
    if (line.length > MAX_QUOTED_LINE_LENGTH) continue;
    seen.add(key);
    lines.push(line);
  }
  return lines;
}

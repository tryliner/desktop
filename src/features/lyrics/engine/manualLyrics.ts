import type {
  LyricsCandidate,
  LyricsContentKind,
  LyricsFormat,
  LyricsSyncLevel,
} from "@/shared/contracts/lyrics";
import { parseRawLyrics, type ParsedLyrics } from "./lyricsParser";

export const MANUAL_LYRICS_PROVIDER = "Pasted";

const LRC_TIMESTAMP = /^\s*\[\d{1,3}:\d{2}(?:[.:]\d{1,3})?\]/m;

function detectFormat(text: string): LyricsFormat {
  if (text.startsWith("<")) return "ttml";
  if (LRC_TIMESTAMP.test(text)) return "lrc";
  return "plain";
}

function detectSyncLevel(parsed: ParsedLyrics): LyricsSyncLevel {
  const timed = parsed.syncedLines.some(
    (line) => line.timeMs > 0 || (line.durationMs ?? 0) > 0,
  );
  if (!timed) return "plain";
  const wordTimed = parsed.syncedLines.some(
    (line) => (line.words?.length ?? 0) > 1,
  );
  return wordTimed ? "word_level" : "line_level";
}

const CONTENT_KIND: Record<LyricsSyncLevel, LyricsContentKind> = {
  plain: "plain",
  line_level: "line_synced",
  word_level: "word_synced",
  syllable_level: "syllable_synced",
};

export function buildManualLyricsCandidate(
  raw: string,
): { candidate: LyricsCandidate; parsed: ParsedLyrics } | null {
  const text = raw.replace(/\r\n?/g, "\n").trim();
  if (!text) return null;

  const format = detectFormat(text);
  const parsed = parseRawLyrics(text, format);
  if (parsed.braccatoLyrics.length === 0) return null;

  const syncLevel = detectSyncLevel(parsed);
  return {
    parsed,
    candidate: {
      provider: MANUAL_LYRICS_PROVIDER,
      contentKind: CONTENT_KIND[syncLevel],
      syncLevel,
      topPriority: true,
      lyrics: { format, content: text },
      quality: {
        total: 100,
        match: 100,
        content: 100,
        sync: syncLevel === "plain" ? 0 : 100,
        source: 100,
        reasons: ["user pasted"],
      },
    },
  };
}

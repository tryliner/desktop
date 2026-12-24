import type { Lyric } from "@braccato/parsers";

export function lineText(line: Lyric | undefined): string {
  if (!line || line.isInstrumental) return "";
  return line.words.replace(/\s+/gu, " ").trim();
}

export function lyricsText(lyrics: Lyric[]): string {
  return lyrics
    .map(lineText)
    .join("\n")
    .replace(/\n{3,}/gu, "\n\n")
    .trim();
}

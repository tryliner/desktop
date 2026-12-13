import { useLyricsStore } from "@/features/lyrics";
import type { Track } from "@/shared/types";
import type { TouchBarTrackInfo, TouchBarWordData } from "../contracts";

type LyricLine = ReturnType<
  typeof useLyricsStore.getState
>["syncedLines"][number];

export function findActiveLineIndex(
  lines: LyricLine[],
  positionMs: number,
): number {
  let idx = -1;
  for (let i = 0; i < lines.length; i++) {
    const prevEnd =
      i > 0 && lines[i - 1].words && lines[i - 1].words!.length > 0
        ? lines[i - 1].words![lines[i - 1].words!.length - 1].endMs
        : i > 0
          ? lines[i - 1].timeMs
          : 0;
    const targetEarlyMs = Math.max(prevEnd, lines[i].timeMs - 600);
    if (targetEarlyMs <= positionMs) {
      idx = i;
    } else {
      break;
    }
  }
  return idx;
}

export function isInstrumentalLine(line: LyricLine): boolean {
  return Boolean(
    line.isInstrumental ||
    (line.text.trim() === "" && (!line.words || line.words.length === 0)) ||
    line.text.trim() === "♪",
  );
}

export function mergeLineWords(line: LyricLine): TouchBarWordData[] {
  const words: TouchBarWordData[] = [];
  if (!line.words || line.words.length === 0) return words;
  const lineText = line.text || "";
  let charCursor = 0;

  for (const w of line.words) {
    if (!w || !w.text) continue;

    if (w.text.trim().length === 0) {
      if (words.length > 0) {
        words[words.length - 1].text += w.text;
      }
      continue;
    }

    const cleanText = w.text.trim();
    const foundIdx = lineText.indexOf(cleanText, charCursor);

    let isContinuationOfPrevWord = false;
    if (words.length > 0) {
      const prev = words[words.length - 1];
      const prevEndsSpace = /\s$/.test(prev.text);
      const currStartsSpace = /^\s/.test(w.text);

      if (foundIdx >= 0) {
        const textBetween = lineText.slice(charCursor, foundIdx);
        const hasSpaceBetween = /\s/.test(textBetween);
        if (!hasSpaceBetween && !prevEndsSpace && !currStartsSpace) {
          isContinuationOfPrevWord = true;
        }
      } else if (!prevEndsSpace && !currStartsSpace) {
        isContinuationOfPrevWord = true;
      }
    }

    if (foundIdx >= 0) {
      charCursor = foundIdx + cleanText.length;
    }

    if (isContinuationOfPrevWord && words.length > 0) {
      const prev = words[words.length - 1];
      prev.text += w.text;
      prev.endMs = Math.max(prev.endMs, w.endMs);
    } else {
      words.push({
        text: w.text,
        timeMs: w.timeMs,
        endMs: w.endMs,
      });
    }
  }
  return words;
}

export function toTrackInfo(track: Track | null): TouchBarTrackInfo | null {
  return track
    ? {
        id: track.id,
        title: track.title,
        artist: track.artists || "",
        album: track.album?.title || "",
        cover: track.coverUrl,
        durationMs: track.durationMs,
      }
    : null;
}

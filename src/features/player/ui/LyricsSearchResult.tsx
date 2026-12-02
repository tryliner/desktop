import { useState } from "react";
import { Loading3Line } from "@mingcute/react";
import { parseRawLyrics } from "@/features/lyrics";
import type { LyricsCandidate } from "@/shared/api";
import { Button, showToast } from "@/shared/ui";
import { useTranslation } from "@/languages";
import type { Track } from "@/shared/types";
import { playerEngine } from "../engine/playerEngine";

export type LyricsSearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "found"; candidate: LyricsCandidate }
  | { status: "not_found" }
  | { status: "error" };

const PREVIEW_LINES = 6;

function previewLines(candidate: LyricsCandidate): string[] {
  const { content, format } = candidate.lyrics;
  let lines: string[];
  try {
    const parsed = parseRawLyrics(content, format);
    lines = parsed.syncedLines.length
      ? parsed.syncedLines.map((line) => line.text)
      : (parsed.plainLyrics ?? "").split("\n");
  } catch {
    lines = content.split("\n");
  }
  return lines
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, PREVIEW_LINES);
}

interface LyricsSearchResultProps {
  state: LyricsSearchState;
  target: Track;
  fallbackTitle: string;
  onDone: () => void;
}

export function LyricsSearchResult({
  state,
  target,
  fallbackTitle,
  onDone,
}: LyricsSearchResultProps) {
  const { t } = useTranslation();
  const [saving, setSaving] = useState(false);

  if (state.status === "loading") {
    return (
      <div className="flex justify-center py-[8px] text-text-tertiary">
        <Loading3Line size={16} className="animate-spin" />
      </div>
    );
  }
  if (state.status === "not_found" || state.status === "error") {
    return (
      <span className="px-[2px] text-caption text-text-tertiary">
        {t(
          state.status === "error"
            ? "player.failed_load_lyrics"
            : "player.find_lyrics.databases_empty",
        )}
      </span>
    );
  }
  if (state.status !== "found") return null;

  const { candidate } = state;
  const matched = candidate.matchedTrack;
  const use = async () => {
    setSaving(true);
    try {
      await playerEngine.saveLyricsForTrack(target, candidate);
      showToast(t("player.find_lyrics.done"), "checkmark");
      onDone();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-0 flex-col gap-[8px] rounded-item bg-fill p-[12px]">
      <div className="flex items-center justify-between gap-[12px]">
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-body font-[600] text-text-primary">
            {matched?.title || fallbackTitle}
            {matched?.artists?.length ? ` · ${matched.artists.join(", ")}` : ""}
          </span>
          <span className="text-caption text-text-tertiary">
            {candidate.provider} ·{" "}
            {t(`player.find_lyrics.sync_${candidate.syncLevel}`)}
          </span>
        </div>
        <Button
          type="button"
          size="sm"
          disabled={saving}
          onClick={() => void use()}
        >
          {t("player.find_lyrics.use")}
        </Button>
      </div>
      <div className="flex flex-col gap-[2px] text-caption text-text-secondary">
        {previewLines(candidate).map((line, i) => (
          <span key={i} className="truncate">
            {line}
          </span>
        ))}
      </div>
    </div>
  );
}

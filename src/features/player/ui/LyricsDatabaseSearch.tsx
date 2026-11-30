import { useEffect, useRef, useState } from "react";
import { api } from "@/shared/api";
import { Button, TextInput } from "@/shared/ui";
import { useTranslation } from "@/languages";
import type { Track } from "@/shared/types";
import {
  LyricsSearchResult,
  type LyricsSearchState,
} from "./LyricsSearchResult";

interface LyricsDatabaseSearchProps {
  target: Track;
  onDone: () => void;
}

export function LyricsDatabaseSearch({
  target,
  onDone,
}: LyricsDatabaseSearchProps) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(target.title);
  const [artist, setArtist] = useState(
    (target.artistList?.[0]?.name || target.artists.split(",")[0] || "").trim(),
  );
  const [matchLength, setMatchLength] = useState(true);
  const [state, setState] = useState<LyricsSearchState>({ status: "idle" });
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const canSearch = title.trim().length > 0 && artist.trim().length > 0;

  const search = async () => {
    if (!canSearch) return;
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setState({ status: "loading" });
    try {
      const result = await api.searchLyrics(
        {
          title,
          artist,
          durationMs: matchLength ? target.durationMs : undefined,
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setState(
        result?.candidate?.lyrics?.content
          ? { status: "found", candidate: result.candidate }
          : { status: "not_found" },
      );
    } catch {
      if (!controller.signal.aborted) setState({ status: "error" });
    }
  };

  return (
    <form
      className="flex min-h-0 flex-col gap-[10px]"
      onSubmit={(event) => {
        event.preventDefault();
        void search();
      }}
    >
      <div className="grid grid-cols-2 gap-[6px]">
        <TextInput
          size="sm"
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t("player.find_lyrics.title_field")}
          aria-label={t("player.find_lyrics.title_field")}
        />
        <TextInput
          size="sm"
          value={artist}
          onChange={(e) => setArtist(e.target.value)}
          placeholder={t("player.find_lyrics.artist_field")}
          aria-label={t("player.find_lyrics.artist_field")}
        />
      </div>
      <div className="flex items-center justify-between gap-[12px]">
        <label className="flex cursor-pointer items-center gap-[6px] text-caption text-text-secondary select-none">
          <input
            type="checkbox"
            checked={matchLength}
            onChange={(e) => setMatchLength(e.target.checked)}
            className="cursor-pointer accent-current"
          />
          {t("player.find_lyrics.match_length")}
        </label>
        <Button
          type="submit"
          size="sm"
          variant="secondary"
          disabled={!canSearch || state.status === "loading"}
        >
          {t("player.find_lyrics.search")}
        </Button>
      </div>
      <LyricsSearchResult
        state={state}
        target={target}
        fallbackTitle={title}
        onDone={onDone}
      />
    </form>
  );
}

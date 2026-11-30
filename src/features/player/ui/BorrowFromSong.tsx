import { useState } from "react";
import { Loading3Line, Search2Line } from "@mingcute/react";
import { useSearchTracks } from "@/features/search";
import { showToast, TextInput } from "@/shared/ui";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import { isLocalTrackId } from "@/shared/media/local";
import type { Track } from "@/shared/types";
import { playerEngine } from "../engine/playerEngine";

interface BorrowFromSongProps {
  target: Track;
  onDone: () => void;
}

function formatDuration(ms: number): string {
  if (!ms) return "";
  const totalSeconds = Math.round(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

export function BorrowFromSong({ target, onDone }: BorrowFromSongProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState(
    `${target.title} ${target.artists.split(",")[0] ?? ""}`.trim(),
  );
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [missId, setMissId] = useState<string | null>(null);
  const { tracks, loading, hasLoaded } = useSearchTracks(query);
  const results = tracks.filter(
    (track) => track.id !== target.id && !isLocalTrackId(track.id),
  );

  const borrowFrom = async (source: Track) => {
    if (pendingId) return;
    setPendingId(source.id);
    setMissId(null);
    const ok = await playerEngine.borrowLyrics(target, source);
    setPendingId(null);
    if (ok) {
      showToast(t("player.find_lyrics.done"), "checkmark");
      onDone();
    } else {
      setMissId(source.id);
    }
  };

  return (
    <div className="flex min-h-0 flex-col gap-[8px]">
      <TextInput
        size="sm"
        autoFocus
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={(e) => e.currentTarget.select()}
        placeholder={t("player.find_lyrics.songs_placeholder")}
        aria-label={t("player.find_lyrics.songs_placeholder")}
        icon={<Search2Line size={14} />}
        rightSlot={
          loading ? (
            <Loading3Line size={14} className="animate-spin" />
          ) : undefined
        }
      />
      <div className="flex max-h-[320px] flex-col gap-[2px] overflow-y-auto">
        {hasLoaded && !loading && results.length === 0 && (
          <span className="px-[8px] py-[6px] text-caption text-text-tertiary">
            {t("player.find_lyrics.songs_empty")}
          </span>
        )}
        {results.map((track) => {
          const isMiss = missId === track.id;
          return (
            <button
              key={track.id}
              type="button"
              disabled={Boolean(pendingId)}
              onClick={() => void borrowFrom(track)}
              className="flex w-full cursor-pointer items-center gap-[10px] rounded-item border-none bg-transparent px-[8px] py-[6px] text-left transition-colors hover:bg-fill-hover disabled:cursor-default"
            >
              {track.coverUrl ? (
                <img
                  src={track.coverUrl}
                  alt=""
                  draggable={false}
                  className="h-[36px] w-[36px] shrink-0 rounded-[6px] object-cover"
                />
              ) : (
                <div className="h-[36px] w-[36px] shrink-0 rounded-[6px] bg-fill" />
              )}
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body font-[500] text-text-primary">
                  {track.title}
                </span>
                <span
                  className={cn(
                    "truncate text-caption",
                    isMiss ? "text-red-400" : "text-text-tertiary",
                  )}
                >
                  {isMiss ? t("player.find_lyrics.songs_miss") : track.artists}
                </span>
              </div>
              {pendingId === track.id ? (
                <Loading3Line
                  size={14}
                  className="shrink-0 animate-spin text-text-secondary"
                />
              ) : (
                <span className="shrink-0 font-mono text-caption text-text-tertiary">
                  {formatDuration(track.durationMs)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { LeftLine, QuoteLeftLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { api } from "@/shared/api";
import type { LyricsCandidate, Track } from "@/shared/contracts";
import { cn } from "@/shared/lib";
import Dialog from "@/shared/ui/Dialog";
import { DialogHeader } from "@/shared/ui";
import { lyricLines } from "../../lib/lyricLines";

const score = (candidate: LyricsCandidate) => candidate.quality?.total ?? 0;

const HISTORY_PAGE = 60;
const MAX_TRACKS = 24;

interface LyricPickerDialogProps {
  open: boolean;
  onClose: () => void;
  onPick: (pick: { trackId: string; line: string }) => void;
}

type Lines =
  | { state: "loading" }
  | { state: "ready"; lines: string[] }
  | { state: "none" }
  | { state: "error" };

/**
 * Picks the lyric quote: a track the owner played (the api only quotes those), then one line of
 * its lyrics. The lyrics come through the same stream the player uses, which also leaves them in
 * the api's cache the quote is checked against on save.
 */
export default function LyricPickerDialog({
  open,
  onClose,
  onPick,
}: LyricPickerDialogProps) {
  const { t } = useTranslation();
  const [tracks, setTracks] = useState<Track[] | null>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [lines, setLines] = useState<Lines>({ state: "loading" });

  useEffect(() => {
    if (!open) return;
    setTrack(null);
    api
      .getHistory(undefined, HISTORY_PAGE)
      .then((page) => {
        const seen = new Set<string>();
        const unique = page.items.flatMap((item) => {
          if (seen.has(item.track.id)) return [];
          seen.add(item.track.id);
          return [item.track];
        });
        setTracks(unique.slice(0, MAX_TRACKS));
      })
      .catch(() => setTracks([]));
  }, [open]);

  useEffect(() => {
    if (!track) return;
    const controller = new AbortController();
    setLines({ state: "loading" });
    void (async () => {
      let best: LyricsCandidate | null = null;
      try {
        for await (const event of api.streamLyrics(
          track.id,
          controller.signal,
          {
            title: track.title,
            artist: track.artists.map((a) => a.name).join(", "),
            durationMs: track.durationMs,
          },
        )) {
          if (event.type === "provider" && event.status === "found") {
            // a find without a score (an old cache entry) loses to any scored one
            if (!best || score(event.candidate) > score(best)) {
              best = event.candidate;
            }
          }
        }
        if (controller.signal.aborted) return;
        const found = best
          ? lyricLines(
              best.lyrics.content,
              best.lyrics.format,
              track.durationMs,
            )
          : [];
        setLines(
          found.length > 0
            ? { state: "ready", lines: found }
            : { state: "none" },
        );
      } catch {
        if (!controller.signal.aborted) setLines({ state: "error" });
      }
    })();
    return () => controller.abort();
  }, [track]);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
      maxWidth={440}
      zIndex={260}
      className="flex flex-col gap-3 p-4"
    >
      <DialogHeader
        title={
          track ? (
            <span className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                aria-label={t("common.back")}
                onClick={() => setTrack(null)}
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-fill text-text-secondary transition-colors duration-150 hover:bg-fill-hover hover:text-text-primary"
              >
                <LeftLine size={16} />
              </button>
              <span className="truncate">{track.title}</span>
            </span>
          ) : (
            t("profile.picker.lyric_title")
          )
        }
        description={
          track
            ? t("profile.picker.lyric_line_hint")
            : t("profile.picker.lyric_track_hint")
        }
      />
      <div className="flex max-h-[52vh] min-h-[180px] flex-col gap-1 overflow-y-auto">
        {!track ? (
          <TrackList tracks={tracks} onPick={setTrack} />
        ) : lines.state === "ready" ? (
          lines.lines.map((line) => (
            <button
              key={line}
              type="button"
              onClick={() => {
                onPick({ trackId: track.id, line });
                onClose();
              }}
              className="flex w-full cursor-pointer items-start gap-2.5 rounded-item border-0 bg-transparent px-3 py-2 text-left text-label font-[500] text-text-secondary transition-colors duration-150 hover:bg-fill-hover hover:text-text-primary"
            >
              <QuoteLeftLine size={14} className="mt-0.5 shrink-0 opacity-50" />
              <span className="min-w-0">{line}</span>
            </button>
          ))
        ) : (
          <Note
            text={
              lines.state === "loading"
                ? t("profile.picker.lyric_loading")
                : lines.state === "none"
                  ? t("profile.picker.lyric_none")
                  : t("profile.picker.lyric_error")
            }
            pulse={lines.state === "loading"}
          />
        )}
      </div>
    </Dialog>
  );
}

function TrackList({
  tracks,
  onPick,
}: {
  tracks: Track[] | null;
  onPick: (track: Track) => void;
}) {
  const { t } = useTranslation();
  if (tracks === null) return <Note text={t("profile.picker.loading")} pulse />;
  if (tracks.length === 0)
    return <Note text={t("profile.picker.lyric_no_history")} />;
  return (
    <>
      {tracks.map((track) => (
        <button
          key={track.id}
          type="button"
          onClick={() => onPick(track)}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-item border-0 bg-transparent p-1.5 text-left transition-colors duration-150 hover:bg-fill-hover"
        >
          {track.cover?.url ? (
            <img
              src={track.cover.url}
              alt=""
              draggable={false}
              className="size-10 shrink-0 rounded-control object-cover"
            />
          ) : (
            <span className="size-10 shrink-0 rounded-control bg-fill" />
          )}
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-label font-[500] text-text-primary">
              {track.title}
            </span>
            <span className="truncate text-caption text-text-secondary">
              {track.artists.map((a) => a.name).join(", ")}
            </span>
          </span>
        </button>
      ))}
    </>
  );
}

function Note({ text, pulse }: { text: string; pulse?: boolean }) {
  return (
    <p
      className={cn(
        "m-auto py-8 text-center text-body text-text-tertiary",
        pulse && "animate-pulse",
      )}
    >
      {text}
    </p>
  );
}

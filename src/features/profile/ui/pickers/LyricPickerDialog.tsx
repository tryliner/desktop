import { useEffect, useMemo, useState } from "react";
import { LeftLine, QuoteLeftLine, SearchLine } from "@mingcute/react";
import { useTranslation } from "@/languages";
import { api, ApiError } from "@/shared/api";
import { cn } from "@/shared/lib";
import Dialog from "@/shared/ui/Dialog";
import { DialogHeader, TextInput } from "@/shared/ui";

const HISTORY_PAGE = 60;
const MAX_SUGGESTIONS = 12;
const SEARCH_DELAY_MS = 250;

/** a song of the list: a search hit or one the owner played */
interface Song {
  id: string;
  title: string;
  artist: string;
  coverUrl: string | null;
}

interface LyricPickerDialogProps {
  open: boolean;
  onClose: () => void;
  onPick: (pick: { trackId: string; line: string }) => void;
}

type Songs =
  { state: "loading" } | { state: "ready"; songs: Song[] } | { state: "error" };

type Lines =
  | { state: "loading" }
  | { state: "ready"; lines: string[] }
  | { state: "none" }
  | { state: "error" };

const songOf = (track: {
  id: string;
  title: string;
  artists: { name: string }[];
  cover?: { url: string } | null;
}): Song => ({
  id: track.id,
  title: track.title,
  artist: track.artists.map((a) => a.name).join(", "),
  coverUrl: track.cover?.url ?? null,
});

/** lowercase letters and digits only, so a filter matches whatever the punctuation */
const bare = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * Picks the lyric quote, everything from the server: search the songs Liner knows by title or
 * artist (recently played ones before typing), pick one, then pick a line of its lyrics, which the
 * server reads from its lyrics cache or the lyrics sources. A filter narrows a long song's lines.
 */
export default function LyricPickerDialog({
  open,
  onClose,
  onPick,
}: LyricPickerDialogProps) {
  const { t } = useTranslation();
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState<Songs>({ state: "loading" });
  const [found, setFound] = useState<Songs | null>(null);
  const [song, setSong] = useState<Song | null>(null);
  const [lines, setLines] = useState<Lines>({ state: "loading" });
  const [filter, setFilter] = useState("");

  // the songs played lately, shown before anything is typed
  useEffect(() => {
    if (!open) return;
    setSong(null);
    setQuery("");
    api
      .getHistory(undefined, HISTORY_PAGE)
      .then((page) => {
        const seen = new Set<string>();
        const songs = page.items.flatMap((item) => {
          if (seen.has(item.track.id)) return [];
          seen.add(item.track.id);
          return [songOf(item.track)];
        });
        setRecent({ state: "ready", songs: songs.slice(0, MAX_SUGGESTIONS) });
      })
      .catch(() => setRecent({ state: "ready", songs: [] }));
  }, [open]);

  // the server's search, a moment after the typing stops
  useEffect(() => {
    const words = query.trim();
    if (!words) {
      setFound(null);
      return;
    }
    const controller = new AbortController();
    setFound({ state: "loading" });
    const timer = setTimeout(() => {
      api
        .searchQuoteTracks(words, controller.signal)
        .then((answer) =>
          setFound({ state: "ready", songs: answer.items.map(songOf) }),
        )
        .catch(() => {
          if (!controller.signal.aborted) setFound({ state: "error" });
        });
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  // the picked song's lines
  useEffect(() => {
    if (!song) return;
    const controller = new AbortController();
    setLines({ state: "loading" });
    setFilter("");
    api
      .getQuoteLines(song.id, controller.signal)
      .then((answer) => setLines({ state: "ready", lines: answer.lines }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const none = error instanceof ApiError && error.status === 404;
        setLines({ state: none ? "none" : "error" });
      });
    return () => controller.abort();
  }, [song]);

  const shownLines = useMemo(() => {
    if (lines.state !== "ready") return [];
    const wanted = bare(filter);
    return wanted
      ? lines.lines.filter((line) => bare(line).includes(wanted))
      : lines.lines;
  }, [filter, lines]);

  const songs = found ?? recent;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
      maxWidth={460}
      zIndex={260}
      className="flex flex-col gap-3 p-4"
    >
      <DialogHeader
        title={
          song ? (
            <span className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                aria-label={t("common.back")}
                onClick={() => setSong(null)}
                className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-control border-0 bg-fill text-text-secondary transition-colors duration-150 hover:bg-fill-hover hover:text-text-primary"
              >
                <LeftLine size={16} />
              </button>
              <span className="truncate">{song.title}</span>
            </span>
          ) : (
            t("profile.picker.lyric_title")
          )
        }
        description={
          song
            ? t("profile.picker.lyric_line_hint")
            : t("profile.picker.lyric_track_hint")
        }
      />
      {song ? (
        lines.state === "ready" && lines.lines.length > 8 ? (
          <TextInput
            size="sm"
            autoFocus
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
            placeholder={t("profile.picker.lyric_filter")}
            icon={<SearchLine size={15} />}
          />
        ) : null
      ) : (
        <TextInput
          size="sm"
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("profile.picker.lyric_search")}
          icon={<SearchLine size={15} />}
        />
      )}
      <div className="flex max-h-[52vh] min-h-[200px] flex-col gap-1 overflow-y-auto">
        {!song ? (
          <SongList songs={songs} searching={found !== null} onPick={setSong} />
        ) : lines.state === "ready" ? (
          shownLines.length > 0 ? (
            shownLines.map((line) => (
              <button
                key={line}
                type="button"
                onClick={() => {
                  onPick({ trackId: song.id, line });
                  onClose();
                }}
                className="flex w-full cursor-pointer items-start gap-2.5 rounded-item border-0 bg-transparent px-3 py-2 text-left text-label font-[500] text-text-secondary transition-colors duration-150 hover:bg-fill-hover hover:text-text-primary"
              >
                <QuoteLeftLine
                  size={14}
                  className="mt-0.5 shrink-0 opacity-50"
                />
                <span className="min-w-0">{line}</span>
              </button>
            ))
          ) : (
            <Note text={t("profile.picker.lyric_no_match")} />
          )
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

function SongList({
  songs,
  searching,
  onPick,
}: {
  songs: Songs;
  /** a search answer, not the recently played songs */
  searching: boolean;
  onPick: (song: Song) => void;
}) {
  const { t } = useTranslation();
  if (songs.state === "loading") {
    return <Note text={t("profile.picker.loading")} pulse />;
  }
  if (songs.state === "error") {
    return <Note text={t("profile.picker.lyric_search_error")} />;
  }
  if (songs.songs.length === 0) {
    return (
      <Note
        text={
          searching
            ? t("profile.picker.lyric_no_results")
            : t("profile.picker.lyric_no_history")
        }
      />
    );
  }
  return (
    <>
      {searching ? null : (
        <span className="px-1.5 pb-1 text-caption font-[500] text-text-tertiary">
          {t("profile.picker.lyric_recent")}
        </span>
      )}
      {songs.songs.map((song) => (
        <button
          key={song.id}
          type="button"
          onClick={() => onPick(song)}
          className="flex w-full cursor-pointer items-center gap-2.5 rounded-item border-0 bg-transparent p-1.5 text-left transition-colors duration-150 hover:bg-fill-hover"
        >
          {song.coverUrl ? (
            <img
              src={song.coverUrl}
              alt=""
              draggable={false}
              className="size-10 shrink-0 rounded-control object-cover"
            />
          ) : (
            <span className="size-10 shrink-0 rounded-control bg-fill" />
          )}
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate text-label font-[500] text-text-primary">
              {song.title}
            </span>
            <span className="truncate text-caption text-text-secondary">
              {song.artist}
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

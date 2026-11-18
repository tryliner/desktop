import { useEffect, useMemo, useState } from "react";
import {
  LeftLine,
  Music2Line,
  QuoteLeftLine,
  RightLine,
  SearchLine,
} from "@mingcute/react";
import { useTranslation } from "@/languages";
import { api, ApiError } from "@/shared/api";
import { cn } from "@/shared/lib";
import Dialog from "@/shared/ui/Dialog";
import { DialogHeader } from "@/shared/ui";
import {
  AutoHeight,
  Cover,
  FadeSwap,
  PickerNote,
  PickerRow,
  SearchField,
  SectionLabel,
  SkeletonRows,
  StepSwap,
} from "./pickerParts";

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
  /** a search request is on its way (the list shown may be the previous answer) */
  const [searching, setSearching] = useState(false);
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
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    // the last answer stays (dimmed) while the next one loads, so typing does not blink the list
    setFound((prev) => (prev?.state === "ready" ? prev : { state: "loading" }));
    setSearching(true);
    const timer = setTimeout(() => {
      api
        .searchQuoteTracks(words, controller.signal)
        .then((answer) =>
          setFound({ state: "ready", songs: answer.items.map(songOf) }),
        )
        .catch(() => {
          if (!controller.signal.aborted) setFound({ state: "error" });
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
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

  // a chorus repeats: each line once, in the order it first comes, without the blank ones
  const uniqueLines = useMemo(() => {
    if (lines.state !== "ready") return [];
    const seen = new Set<string>();
    return lines.lines.flatMap((raw) => {
      const line = raw.trim();
      if (!line || seen.has(line)) return [];
      seen.add(line);
      return [line];
    });
  }, [lines]);

  const shownLines = useMemo(() => {
    const wanted = bare(filter);
    return wanted
      ? uniqueLines.filter((line) => bare(line).includes(wanted))
      : uniqueLines;
  }, [filter, uniqueLines]);

  const songs = found ?? recent;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (!next ? onClose() : undefined)}
      maxWidth={460}
      zIndex={260}
      className="flex flex-col"
    >
      <AutoHeight className="flex flex-col gap-3">
        <DialogHeader
          title={t("profile.picker.lyric_title")}
          description={
            song
              ? t("profile.picker.lyric_line_hint")
              : t("profile.picker.lyric_track_hint")
          }
        />

        <StepSwap
          stepKey={song ? `lines:${song.id}` : "songs"}
          direction={song ? 1 : -1}
          className="flex min-h-0 flex-col gap-3"
        >
          {song ? (
            <div className="flex shrink-0 items-center gap-3 rounded-item bg-fill-subtle p-1.5 pr-2">
              <Cover url={song.coverUrl} icon={<Music2Line size={18} />} />
              <span className="flex min-w-0 flex-1 flex-col gap-0.5 leading-tight">
                <span className="truncate text-label font-[600] text-text-primary">
                  {song.title}
                </span>
                <span className="truncate text-caption font-[500] text-text-secondary">
                  {song.artist}
                </span>
              </span>
              <button
                type="button"
                onClick={() => setSong(null)}
                className="flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded-control border-0 bg-fill px-2.5 text-body font-[500] text-text-secondary transition-[background-color,color,transform] duration-150 hover:bg-fill-hover hover:text-text-primary active:scale-[0.96]"
              >
                <LeftLine size={14} />
                {t("common.back")}
              </button>
            </div>
          ) : null}

          {song ? (
            uniqueLines.length > 8 ? (
              <SearchField
                autoFocus
                value={filter}
                onChange={setFilter}
                placeholder={t("profile.picker.lyric_filter")}
              />
            ) : null
          ) : (
            <SearchField
              autoFocus
              value={query}
              onChange={setQuery}
              placeholder={t("profile.picker.lyric_search")}
            />
          )}

          {/* one height for every state, so the dialog never jumps */}
          <div className="-mx-1 flex h-[min(52vh,400px)] flex-col overflow-y-auto px-1">
            {!song ? (
              <FadeSwap
                swapKey={
                  found ? `found:${found.state}` : `recent:${recent.state}`
                }
                className={cn(
                  "flex flex-1 flex-col gap-1 transition-opacity duration-150",
                  searching && found?.state === "ready" && "opacity-55",
                )}
              >
                <SongList
                  songs={songs}
                  searching={found !== null}
                  onPick={setSong}
                />
              </FadeSwap>
            ) : (
              <FadeSwap
                swapKey={`${lines.state}:${shownLines.length === 0}`}
                className="flex flex-1 flex-col gap-1"
              >
                {lines.state === "loading" ? (
                  <SkeletonRows count={7} cover={false} />
                ) : lines.state !== "ready" ? (
                  <PickerNote
                    icon={<QuoteLeftLine size={18} />}
                    text={
                      lines.state === "none"
                        ? t("profile.picker.lyric_none")
                        : t("profile.picker.lyric_error")
                    }
                  />
                ) : shownLines.length === 0 ? (
                  <PickerNote
                    icon={<SearchLine size={18} />}
                    text={t("profile.picker.lyric_no_match")}
                  />
                ) : (
                  shownLines.map((line) => (
                    <button
                      key={line}
                      type="button"
                      onClick={() => {
                        onPick({ trackId: song.id, line });
                        onClose();
                      }}
                      className="group flex w-full shrink-0 cursor-pointer items-start gap-2.5 rounded-item border-0 bg-fill-subtle px-3 py-2.5 text-left transition-[background-color,transform] duration-150 hover:bg-fill-hover active:scale-[0.99]"
                    >
                      <QuoteLeftLine
                        size={14}
                        className="mt-[3px] shrink-0 text-text-tertiary transition-colors duration-150 group-hover:text-text-primary"
                      />
                      <span className="min-w-0 text-label leading-[1.4] font-[500] text-text-secondary transition-colors duration-150 group-hover:text-text-primary">
                        {line}
                      </span>
                    </button>
                  ))
                )}
              </FadeSwap>
            )}
          </div>
        </StepSwap>
      </AutoHeight>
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
  if (songs.state === "loading") return <SkeletonRows />;
  if (songs.state === "error") {
    return (
      <PickerNote
        icon={<SearchLine size={18} />}
        text={t("profile.picker.lyric_search_error")}
      />
    );
  }
  if (songs.songs.length === 0) {
    return (
      <PickerNote
        icon={searching ? <Music2Line size={18} /> : <SearchLine size={18} />}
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
        <SectionLabel>{t("profile.picker.lyric_recent")}</SectionLabel>
      )}
      {songs.songs.map((song) => (
        <PickerRow
          key={song.id}
          onClick={() => onPick(song)}
          cover={<Cover url={song.coverUrl} icon={<Music2Line size={18} />} />}
          title={song.title}
          subtitle={song.artist}
          trailing={
            <RightLine
              size={16}
              className="shrink-0 text-text-tertiary opacity-0 transition-opacity duration-150 group-hover:opacity-100"
            />
          }
        />
      ))}
    </>
  );
}

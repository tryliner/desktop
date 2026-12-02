import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertLine,
  CheckFill,
  DownLine,
  LeftLine,
  RightLine,
} from "@mingcute/react";
import type { Lyric } from "@braccato/parsers";
import { useLyricsStore } from "../store/lyricsStore";
import {
  LyricsProviderIsland,
  useOffsetControlVisible,
} from "./LyricsProviderIsland";
import { ReportLyricsDialog, type ReportedTrack } from "./ReportLyricsDialog";
import { usePlayerStore } from "@/features/player/store/playerStore";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { LyricsSyncLevel } from "@/shared/contracts/lyrics";

const ICON_BUTTON =
  "w-[26px] h-[26px] min-w-[26px] min-h-[26px] max-h-[26px] rounded-control flex items-center justify-center text-white/70 hover:text-white hover:bg-white/10 active:scale-95 transition-all border-none bg-transparent cursor-pointer";

function GeniusIcon({ size, className }: { size: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      className={className}
      aria-hidden
    >
      <path d="M0 6.827c0 2.164.79 4.133 2.167 5.51.393.393.786.59 1.18.983h.195c.197 0 .196-.196.196-.196-.393-.787-.588-1.77-.588-2.754 0-2.164.982-4.329 2.36-5.706V1.518c0-.197-.197-.196-.197-.196h-2.95C.789 2.896 0 4.664 0 6.827zm2.559 12.59c2.36 2.164 5.31 3.343 8.851 3.343 7.082 0 12.59-5.702 12.59-12.586 0-3.344-1.378-6.492-3.542-8.656h-.196c0-.197-.196 0-.196 0 .59 1.574.983 3.147.983 4.918 0 7.278-5.902 13.373-13.377 13.373-1.77 0-3.344-.393-4.917-.983-.197 0-.196.199-.196.395zm5.9-11.998c0 .59.395 1.178.788 1.571h.392c3.54 1.18 4.722-.193 4.722-1.767V5.056c0-.196.196-.196.196-.196h.787c.197 0 .196-.196.196-.196-.196-1.18-.784-2.358-1.571-3.342h-2.363c0-.197-.196 0-.196.196v2.95c0 1.574-1.18 2.754-2.754 2.951 0-.197-.196 0-.196 0z" />
    </svg>
  );
}

type SyncKind = "plain" | "line" | "word" | "syllable";

const DIM = 0.4;

// Three text rows; the lit part shows what the sync follows: nothing, the line, words or syllables.
function SyncIcon({ kind }: { kind: SyncKind }) {
  const bar = (x: number, y: number, w: number, lit: boolean) => (
    <rect
      key={`${x}-${y}`}
      x={x}
      y={y}
      width={w}
      height="2"
      rx="1"
      fill="currentColor"
      opacity={lit ? 1 : DIM}
    />
  );
  const middle =
    kind === "plain"
      ? [bar(1, 7, 14, false)]
      : kind === "line"
        ? [bar(1, 7, 14, true)]
        : kind === "word"
          ? [
              bar(1, 7, 4, true),
              bar(6.5, 7, 3.5, true),
              bar(11.5, 7, 3.5, false),
            ]
          : [
              bar(1, 7, 2.5, true),
              bar(4.5, 7, 2.5, true),
              bar(8, 7, 2.5, false),
              bar(11.5, 7, 3.5, false),
            ];
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden>
      {bar(1, 2, 14, false)}
      {middle}
      {bar(1, 12, 9, false)}
    </svg>
  );
}

// What the loaded text really carries, not what the provider claims: a provider can be listed as
// word-level while the text that came back is timed by line only.
function syncKindOf(lyrics: Lyric[], rawFormat: string | null): SyncKind {
  let word = false;
  let syllable = false;
  for (const line of lyrics) {
    if (line.isInstrumental) continue;
    const parts = line.parts ?? [];
    const timed = parts.filter(
      (part) => part.durationMs !== 0 && part.words.trim() !== "",
    );
    // a line timed as a whole is one part; words or syllables are several
    if (timed.length < 2) continue;
    word = true;
    for (let i = 1; i < parts.length; i++) {
      const [prev, next] = [parts[i - 1], parts[i]];
      // two parts with no space between them are pieces of one word
      const joined =
        prev.words.trim() !== "" &&
        next.words.trim() !== "" &&
        !/\s$/u.test(prev.words) &&
        !/^\s/u.test(next.words);
      if (joined) {
        syllable = true;
        break;
      }
    }
    if (syllable) break;
  }
  if (syllable) return "syllable";
  if (word) return "word";
  const hasLineTimings = lyrics.some(
    (line) => line.startTimeMs !== 0 || line.durationMs !== 0,
  );
  if (hasLineTimings) return "line";
  return rawFormat === "plain" || lyrics.length > 0 ? "plain" : "line";
}

// Kotoba reads the level off the text it stores and the api passes it on, so it is the one to trust
const KIND_OF_LEVEL: Record<LyricsSyncLevel, SyncKind> = {
  plain: "plain",
  line_level: "line",
  word_level: "word",
  syllable_level: "syllable",
};

const SYNC_LABELS: Record<string, Record<SyncKind, string>> = {
  en: { plain: "Plain", line: "Line", word: "Word", syllable: "Syllable" },
  ru: { plain: "Текст", line: "Строки", word: "Слова", syllable: "Слоги" },
  uk: { plain: "Текст", line: "Рядки", word: "Слова", syllable: "Склади" },
};

const GENIUS_LABELS: Record<string, string> = {
  en: "Search on Genius",
  ru: "Найти на Genius",
  uk: "Знайти на Genius",
};

function buildGeniusDuckUrl(artist?: string, title?: string): string {
  const query = `!ducky site:genius.com ${[artist, title]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ")}`;
  return `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
}

function NotchDivider() {
  return <div aria-hidden className="w-[1px] h-[14px] bg-white/15 mx-[1px]" />;
}

function ProviderSwitcher({ showSync }: { showSync: boolean }) {
  const sync = useSyncLevel();
  const availableProviders = useLyricsStore((s) => s.availableProviders);
  const activeProvider = useLyricsStore((s) => s.activeProvider);
  const selectProvider = useLyricsStore((s) => s.selectProvider);

  const [menuOpen, setMenuOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  const currentIndex = Math.max(
    0,
    availableProviders.findIndex((p) => p.provider === activeProvider),
  );
  const currentProvider = availableProviders[currentIndex];
  if (!currentProvider) return null;
  const count = availableProviders.length;
  const hasMultiple = count > 1;

  const step = (e: React.MouseEvent<HTMLButtonElement>, delta: number) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.blur();
    selectProvider(
      availableProviders[(currentIndex + delta + count) % count].provider,
    );
  };

  return (
    <div
      ref={containerRef}
      className="relative inline-flex h-[26px] items-center gap-[2px] text-white select-none"
    >
      {hasMultiple && (
        <button
          type="button"
          onClick={(e) => step(e, -1)}
          aria-label="Previous provider"
          className={ICON_BUTTON}
        >
          <LeftLine size={14} />
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          if (hasMultiple) setMenuOpen((v) => !v);
        }}
        aria-haspopup={hasMultiple ? "listbox" : undefined}
        aria-expanded={hasMultiple ? menuOpen : undefined}
        className={cn(
          "flex h-[26px] items-center gap-[6px] rounded-control border-none bg-transparent px-[8px] text-caption font-[500] text-white transition-all",
          hasMultiple ? "cursor-pointer hover:bg-white/10" : "cursor-default",
        )}
      >
        {showSync && (
          <span
            title={sync.label}
            aria-label={sync.label}
            className="flex shrink-0 items-center text-white/70"
          >
            <SyncIcon kind={sync.kind} />
          </span>
        )}
        <span className="max-w-[120px] truncate">
          {currentProvider.provider}
        </span>
        {hasMultiple && (
          <span className="font-mono text-[10px] text-white/50">
            {currentIndex + 1}/{count}
          </span>
        )}
        {hasMultiple && (
          <DownLine
            size={12}
            className={cn(
              "text-white/50 transition-transform duration-150",
              menuOpen && "rotate-180",
            )}
          />
        )}
      </button>

      {hasMultiple && (
        <button
          type="button"
          onClick={(e) => step(e, 1)}
          aria-label="Next provider"
          className={ICON_BUTTON}
        >
          <RightLine size={14} />
        </button>
      )}

      <AnimatePresence>
        {menuOpen && hasMultiple && (
          <motion.div
            role="listbox"
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="absolute top-full left-0 z-50 mt-[6px] flex min-w-[160px] flex-col gap-[2px] rounded-item bg-black/80 p-[4px] text-white backdrop-blur-2xl"
          >
            {availableProviders.map((option, idx) => {
              const isActive = option.provider === currentProvider.provider;
              return (
                <button
                  key={option.provider}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => {
                    selectProvider(option.provider);
                    setMenuOpen(false);
                  }}
                  className={cn(
                    "flex w-full cursor-pointer items-center justify-between gap-[8px] rounded-control border-none px-[8px] py-[6px] text-left text-caption transition-colors",
                    isActive
                      ? "bg-white/15 font-[500] text-white"
                      : "bg-transparent font-[400] text-white/70 hover:bg-white/10 hover:text-white",
                  )}
                >
                  <span className="truncate">{option.provider}</span>
                  {isActive ? (
                    <CheckFill size={14} className="shrink-0 text-white" />
                  ) : (
                    <span className="shrink-0 font-mono text-[10px] text-white/40">
                      {idx + 1}
                    </span>
                  )}
                </button>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function useSyncLevel(): { kind: SyncKind; label: string } {
  const { locale } = useTranslation();
  const availableProviders = useLyricsStore((s) => s.availableProviders);
  const activeProvider = useLyricsStore((s) => s.activeProvider);
  const rawFormat = useLyricsStore((s) => s.rawFormat);
  const braccatoLyrics = useLyricsStore((s) => s.braccatoLyrics);

  const current =
    availableProviders.find((p) => p.provider === activeProvider) ??
    availableProviders[0];
  // the loaded text is the active provider's: what the server says it is wins; only a text with no
  // provider data (a saved or local one) is judged from its parsed lines
  const kind = current
    ? KIND_OF_LEVEL[current.syncLevel]
    : syncKindOf(braccatoLyrics, rawFormat);
  return { kind, label: (SYNC_LABELS[locale] ?? SYNC_LABELS.en)[kind] };
}

function GeniusButton() {
  const { locale } = useTranslation();
  const currentTrack = usePlayerStore((s) => s.currentTrack);
  if (!currentTrack?.title && !currentTrack?.artists) return null;
  const label = GENIUS_LABELS[locale] ?? GENIUS_LABELS.en;

  // wrapped so the notch's corner rounding finds it when it is the first or last group
  return (
    <div className="flex">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          const url = buildGeniusDuckUrl(
            currentTrack.artists,
            currentTrack.title,
          );
          window.open(url, "_blank", "noopener,noreferrer");
        }}
        aria-label={label}
        title={label}
        className={ICON_BUTTON}
      >
        <GeniusIcon size={13} />
      </button>
    </div>
  );
}

// opens the report form for the lyrics on screen; the track is taken when it opens, so a track
// change while the form is open does not swap what is being reported
function ReportButton() {
  const { t } = useTranslation();
  const [track, setTrack] = useState<ReportedTrack | null>(null);
  const [open, setOpen] = useState(false);
  const label = t("player.report_lyrics.title");

  return (
    <div className="flex">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          e.currentTarget.blur();
          const current = usePlayerStore.getState().currentTrack;
          if (!current) return;
          setTrack({
            id: current.id,
            title: current.title,
            artist: current.artists,
            durationMs: current.durationMs,
          });
          setOpen(true);
        }}
        aria-label={label}
        title={label}
        className={ICON_BUTTON}
      >
        <AlertLine size={14} />
      </button>
      <ReportLyricsDialog
        track={track}
        open={open}
        onClose={() => setOpen(false)}
      />
    </div>
  );
}

interface LyricsNotchControlsProps {
  hasLyrics: boolean;
  findLyrics?: ReactNode;
}

// The lyrics controls of the fullscreen top notch: source with its sync level, Genius, timing offset
// and the report form.
// Each group is a direct child of the notch so its corner rounding reaches the outer buttons.
export function LyricsNotchControls({
  hasLyrics,
  findLyrics,
}: LyricsNotchControlsProps) {
  const providerCount = useLyricsStore((s) => s.availableProviders.length);
  const hasTrackQuery = usePlayerStore((s) =>
    Boolean(s.currentTrack?.title || s.currentTrack?.artists),
  );
  const offsetVisible = useOffsetControlVisible();
  const hasTrack = usePlayerStore((s) => Boolean(s.currentTrack?.id));

  const groups: { key: string; node: ReactNode }[] = [];
  if (providerCount > (hasLyrics ? 0 : 1)) {
    groups.push({
      key: "provider",
      node: <ProviderSwitcher showSync={hasLyrics} />,
    });
  }
  if (hasTrackQuery) {
    groups.push({ key: "genius", node: <GeniusButton /> });
  }
  if (findLyrics) {
    groups.push({ key: "find", node: findLyrics });
  }
  if (hasLyrics && offsetVisible) {
    groups.push({ key: "offset", node: <LyricsProviderIsland /> });
  }
  if (hasLyrics && hasTrack) {
    groups.push({ key: "report", node: <ReportButton /> });
  }

  return (
    <>
      {groups.map((group, i) => (
        <Fragment key={group.key}>
          {i > 0 && <NotchDivider />}
          {group.node}
        </Fragment>
      ))}
    </>
  );
}

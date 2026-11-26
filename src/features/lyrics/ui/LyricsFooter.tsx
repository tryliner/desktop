import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckFill, DownLine } from "@mingcute/react";
import type { Lyric } from "@braccato/parsers";
import { useLyricsStore } from "../store/lyricsStore";
import { usePlayerStore } from "@/features/player/store/playerStore";
import { useTranslation } from "@/languages";
import { cn } from "@/shared/lib";
import type { LyricsSyncLevel } from "@/shared/contracts/lyrics";

const PILL_BASE =
  "inline-flex h-[32px] items-center gap-[6px] rounded-full border border-white/[0.12] bg-white/[0.08] px-[13px] text-caption font-[500] tracking-[-0.01em] leading-none text-white/90 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_2px_8px_rgba(0,0,0,0.16)] transition-[background-color,border-color,color,transform,box-shadow] duration-150 select-none";

const PILL_INTERACTIVE =
  "group cursor-pointer hover:border-white/[0.22] hover:bg-white/[0.14] hover:text-white hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_4px_12px_rgba(0,0,0,0.22)] active:scale-[0.97]";

const PILL_PASSIVE =
  "cursor-default border-white/[0.1] bg-white/[0.06] text-white/80";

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
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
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

function buildGeniusDuckUrl(artist?: string, title?: string): string {
  const query = `!ducky site:genius.com ${[artist, title]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(" ")}`;
  return `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
}

export function LyricsFooter() {
  const { locale } = useTranslation();
  const availableProviders = useLyricsStore(
    (state) => state.availableProviders,
  );
  const activeProvider = useLyricsStore((state) => state.activeProvider);
  const selectProvider = useLyricsStore((state) => state.selectProvider);
  const currentTrack = usePlayerStore((state) => state.currentTrack);
  const rawFormat = useLyricsStore((state) => state.rawFormat);
  const braccatoLyrics = useLyricsStore((state) => state.braccatoLyrics);

  const [menuOpen, setMenuOpen] = useState(false);
  const sourceRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onMouseDown = (e: MouseEvent) => {
      if (sourceRef.current && !sourceRef.current.contains(e.target as Node)) {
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
  const currentProvider =
    availableProviders[currentIndex] ?? availableProviders[0];
  const hasMultiple = availableProviders.length > 1;
  const providerName = currentProvider?.provider ?? activeProvider;

  const isRu = locale === "ru";
  const isUk = locale === "uk";
  const geniusLabel = isRu
    ? "Найти на Genius"
    : isUk
      ? "Знайти на Genius"
      : "Search on Genius";

  // the loaded text is the active provider's: what the server says it is wins; only a text with no
  // provider data (a saved or local one) is judged from its parsed lines
  const reportedKind = currentProvider
    ? KIND_OF_LEVEL[currentProvider.syncLevel]
    : undefined;
  const syncKind = reportedKind ?? syncKindOf(braccatoLyrics, rawFormat);
  const syncLabel = (SYNC_LABELS[locale] ?? SYNC_LABELS.en)[syncKind];

  const hasTrackQuery = Boolean(currentTrack?.title || currentTrack?.artists);
  if (!providerName && !hasTrackQuery) return null;

  const handleGeniusClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!currentTrack) return;
    const url = buildGeniusDuckUrl(currentTrack.artists, currentTrack.title);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  return (
    <div
      data-no-window-drag
      className="flex flex-col items-start gap-[8px] select-none"
    >
      <div className="flex flex-wrap items-center gap-[8px]">
        {providerName && (
          <div ref={sourceRef} className="relative">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (hasMultiple) setMenuOpen((v) => !v);
              }}
              aria-haspopup={hasMultiple ? "listbox" : undefined}
              aria-expanded={hasMultiple ? menuOpen : undefined}
              className={cn(
                PILL_BASE,
                hasMultiple ? PILL_INTERACTIVE : PILL_PASSIVE,
              )}
            >
              <span className="max-w-[160px] truncate whitespace-nowrap">
                {providerName}
              </span>
              {hasMultiple && (
                <DownLine
                  size={12}
                  className={cn(
                    "text-white/55 transition-[transform,color] duration-150 group-hover:text-white/85",
                    menuOpen ? "rotate-180" : "",
                  )}
                />
              )}
            </button>

            <AnimatePresence>
              {menuOpen && hasMultiple && (
                <motion.div
                  role="listbox"
                  initial={{ opacity: 0, scale: 0.96, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.96, y: 4 }}
                  transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute bottom-full left-0 mb-[8px] min-w-[168px] rounded-[14px] border border-white/[0.12] bg-black/70 p-[4px] shadow-[0_8px_24px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.1)] backdrop-blur-2xl z-50 flex flex-col gap-[2px] text-white"
                >
                  {availableProviders.map((option, idx) => {
                    const isActive = option.provider === providerName;
                    return (
                      <button
                        key={option.provider}
                        type="button"
                        role="option"
                        aria-selected={isActive}
                        onClick={(e) => {
                          e.stopPropagation();
                          selectProvider(option.provider);
                          setMenuOpen(false);
                        }}
                        className={cn(
                          "flex w-full items-center justify-between gap-[8px] rounded-[10px] border-none px-[10px] py-[7px] text-left text-caption transition-colors cursor-pointer",
                          isActive
                            ? "bg-white/15 text-white font-[500]"
                            : "bg-transparent text-white/70 hover:bg-white/10 hover:text-white font-[400]",
                        )}
                      >
                        <span className="truncate">{option.provider}</span>
                        {isActive ? (
                          <CheckFill
                            size={14}
                            className="shrink-0 text-white"
                          />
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
        )}

        {hasTrackQuery && (
          <button
            type="button"
            onClick={handleGeniusClick}
            className={cn(PILL_BASE, PILL_INTERACTIVE)}
          >
            <GeniusIcon
              size={13}
              className="shrink-0 text-white/75 transition-colors duration-150 group-hover:text-white"
            />
            <span className="whitespace-nowrap">{geniusLabel}</span>
          </button>
        )}
      </div>

      {providerName && (
        <div className={cn(PILL_BASE, PILL_PASSIVE)}>
          <SyncIcon kind={syncKind} />
          <span className="whitespace-nowrap">{syncLabel}</span>
        </div>
      )}
    </div>
  );
}

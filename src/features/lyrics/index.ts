export {
  parseRawLyrics,
  applyLyricsOffset,
  type ParsedLyrics,
  type WordData,
} from "./engine/lyricsParser";
export {
  useLyricsStore,
  hasSyncedLyricsSources,
  type LyricsProviderOption,
} from "./store/lyricsStore";
export {
  lyricsCache,
  isLyricsCandidate,
  shouldCacheLyricsCandidate,
  isProvisionalLyricsCandidate,
  mergeLyricsProvider,
  compareLyricsCandidates,
  isBetterLyricsCandidate,
  isWordLevelSync,
  lyricsTtlMs,
  type CachedLyricsItem,
} from "./store/lyricsCache";
export {
  readHeldLyrics,
  storeLyrics,
  needsServerCheck,
  conditionalEtag,
  markLyricsChecked,
  markLyricsStale,
  markAllLyricsStale,
  hasStoredLyrics,
  removeStoredLyrics,
  type HeldLyrics,
} from "./store/lyricsLibrary";
export {
  useLyricsAnimator,
  type LyricsWord,
  type SyncedLine,
} from "./hooks/useLyricsAnimator";
export {
  LyricsProviderIsland,
  useOffsetControlVisible,
} from "./ui/LyricsProviderIsland";
export { LyricsNotchControls } from "./ui/LyricsNotchControls";
export {
  LyricsCanvasRenderer,
  type LyricsClock,
  type EdgesListener,
} from "./canvas/lyricsCanvasRenderer";
export { LyricsReportMenu } from "./ui/LyricsReportMenu";
export {
  TrackLyricsLoader,
  lyricsHint,
  type LyricsHint,
} from "./engine/trackLyricsLoader";

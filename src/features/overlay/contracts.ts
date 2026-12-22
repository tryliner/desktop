export type OverlayPosition = "top-left" | "top-center" | "top-right";

export interface OverlaySettings {
  enabled: boolean;
  position: OverlayPosition;
  shortcut: string;
  autoShowOnMinimize: boolean;
  alwaysOnTop: boolean;
  /** also bring the overlay up whenever the main window loses focus */
  autoShowOnBlur: boolean;
  /** show the overlay where it was last dragged instead of at the chosen corner */
  rememberPosition: boolean;
}

export interface OverlayTrackInfo {
  id?: string;
  title: string;
  artist: string;
  album?: string;
  cover?: string | null;
  coverUrl?: string;
  durationMs?: number;
}

export interface OverlayStatePayload {
  status: "playing" | "paused" | "loading" | "buffering" | "idle" | "error";
  track: OverlayTrackInfo | null;
  positionMs: number;
  positionAt?: number;
  playbackRate?: number;
  durationMs: number;
  volume: number;
  isLiked: boolean;
  /** only in the initial state: whether the overlay window is on screen right now */
  visible?: boolean;
  /** the track's line- or word-synced lyrics; null for plain lyrics or none */
  lyrics?: OverlayLyrics | null;
  /** the pixel mascot easter egg dances on the lyrics tray */
  mascot?: boolean;
  accent?: string;
  /** a double click on the card brings the main window up */
  openMainOnDoubleClick?: boolean;
}

export interface OverlayLyricWord {
  /** start and end, ms into the track (the lyrics offset already applied) */
  t: number;
  e: number;
  text: string;
}

export interface OverlayLyricLine {
  t: number;
  /** empty for an instrumental break */
  text: string;
  words?: OverlayLyricWord[];
}

export interface OverlayLyrics {
  trackId: string;
  /** every sung line has word timings */
  wordLevel: boolean;
  lines: OverlayLyricLine[];
}

export interface OverlayAction {
  type:
    | "togglePlay"
    | "play"
    | "pause"
    | "next"
    | "prev"
    | "seek"
    | "seekBy"
    | "toggleMute"
    | "like"
    | "toggleShuffle"
    | "cycleRepeat"
    | "setPlaybackRate"
    | "setPitchSemitones"
    | "setPitchLinked"
    | "setReverbEnabled"
    | "setReverbLevel"
    | "setEqEnabled"
    | "setEqGains"
    | "volumeUp"
    | "volumeDown"
    | "setVolume"
    | "focusMainWindow"
    | "closeOverlay"
    // the overlay page moving its own window with the cursor (Windows)
    | "dragStart"
    | "dragEnd"
    // the lyrics tray under the card needs the window taller ({ open: boolean })
    | "lyricsTray";
  payload?: OverlayActionPayload;
}

/** the fields overlay actions carry; each handler reads the one its action uses (and checks it) */
export interface OverlayActionPayload {
  /** seek */
  positionMs?: number;
  /** seekBy */
  deltaMs?: number;
  /** setVolume, 0..1 */
  volume?: number;
  /** lyricsTray */
  open?: boolean;
  /** like from the global shortcut while the main window is hidden */
  fromGlobalShortcut?: boolean;
  /** setPlaybackRate */
  rate?: number;
  /** setPitchSemitones */
  semitones?: number;
  /** setPitchLinked */
  linked?: boolean;
  /** setReverbEnabled / setEqEnabled */
  enabled?: boolean;
  /** setReverbLevel */
  level?: number;
  /** setEqGains */
  gains?: number[];
}

export type LyricsFormat = "plain" | "lrc" | "ttml" | "qrc" | "richsync";

export type LyricsContentKind =
  "plain" | "line_synced" | "word_synced" | "syllable_synced";

export type LyricsSyncLevel =
  "plain" | "line_level" | "word_level" | "syllable_level";

export interface RawLyricsCandidate {
  matchedTrack?: {
    title?: string;
    artists?: string[];
    durationMs?: number;
  };
  lyrics: {
    format: LyricsFormat;
    content: string;
  };
  syncHint?: LyricsContentKind;
}

export interface LyricsQuality {
  total: number;
  match: number;
  content: number;
  sync: number;
  source: number;
  reasons: string[];
}

export interface LyricsCandidate extends RawLyricsCandidate {
  provider: string;
  contentKind: LyricsContentKind;
  syncLevel: LyricsSyncLevel;
  topPriority?: boolean;
  quality: LyricsQuality;
}

export interface LyricsSearchResult {
  provider?: string;
  cached: boolean;
  candidate: LyricsCandidate;
}

// the lyrics answers have no response schema on the server (they stay
// byte-identical for partners), so these stay hand-written
export type LyricsStreamEvent =
  // made by the client, not sent by the server: the ETag of the text that follows (or of the
  // instrumental answer), to ask with If-None-Match next time
  | { type: "validator"; etag: string }
  // made by the client for a 304: the text it holds is still the current one
  | { type: "unchanged" }
  | {
      type: "metadata";
      track: {
        id: string;
        title: string;
        artists: { id: string | null; name: string }[];
        durationMs: number | null;
      };
    }
  | {
      type: "provider";
      provider: string;
      status: "found";
      syncLevel: LyricsSyncLevel;
      candidate: LyricsCandidate;
      durationMs?: number;
    }
  | {
      type: "provider";
      provider: string;
      status: "not_found";
      instrumental?: true;
      durationMs?: number;
    }
  | {
      type: "provider";
      provider: string;
      status: "error";
      message: string;
      durationMs?: number;
    }
  | {
      type: "done";
      cached: boolean;
      best?: {
        provider: string;
        quality: number;
        syncLevel: LyricsSyncLevel;
      };
      status?: "not_found";
      // nothing has words and a source says the song is an instrumental
      instrumental?: true;
    };

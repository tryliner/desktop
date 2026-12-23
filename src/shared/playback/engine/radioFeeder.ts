import { usePlayerStore } from "../store/playerStore";
import { type PlayerState } from "../store/playerStoreTypes";
import { isHiddenTrack } from "../store/hiddenStore";
import {
  isDailyMixContext,
  isRadioContext,
  isWaveContext,
  similarBatchSize,
} from "./radioMode";
import { api, type ApiRadioTrack, type WaveOptions } from "@/shared/api";
import { toClientTrack } from "@/shared/api/track";
import type { RadioSource } from "@/shared/api/endpoints/catalog";
import { isLocalTrackId } from "@/shared/media/local";
import { log } from "@/shared/utils/logger";

function continuesWithSimilar(state: PlayerState): boolean {
  return (
    state.autoplaySimilar &&
    state.repeat === "off" &&
    !isDailyMixContext(state.playbackContext)
  );
}

export function radioSourceLabel(source: RadioSource): string {
  return source === "liner"
    ? "LINER radio"
    : `${source.toUpperCase()} radio (fallback)`;
}

export interface RadioFeederHost {
  currentSession(): number;
  onAppended(state: PlayerState): void;
}

export class RadioFeeder {
  private appendTimeout: ReturnType<typeof setTimeout> | null = null;
  private fetchInFlight: Promise<void> | null = null;
  private waveOptions: Pick<WaveOptions, "style" | "discovery"> = {};

  constructor(private readonly host: RadioFeederHost) {}

  setWaveOptions(options: Pick<WaveOptions, "style" | "discovery">): void {
    this.waveOptions = options;
  }

  settings(): Pick<WaveOptions, "style" | "discovery"> {
    return this.waveOptions;
  }

  cancelScheduled(): void {
    if (this.appendTimeout) {
      clearTimeout(this.appendTimeout);
      this.appendTimeout = null;
    }
  }

  reset(): void {
    this.cancelScheduled();
    this.fetchInFlight = null;
  }

  schedule(session: number, seedTrackId: string): void {
    if (this.appendTimeout) {
      clearTimeout(this.appendTimeout);
      this.appendTimeout = null;
    }

    this.appendTimeout = setTimeout(() => {
      void this.appendNow(session, seedTrackId);
    }, 400);
  }

  appendNow(session: number, seedTrackId: string): Promise<void> {
    if (this.fetchInFlight) return this.fetchInFlight;
    const run = this.fetchAndAppend(session, seedTrackId).finally(() => {
      if (this.fetchInFlight === run) this.fetchInFlight = null;
    });
    this.fetchInFlight = run;
    return run;
  }

  private async fetchAndAppend(
    session: number,
    seedTrackId: string,
  ): Promise<void> {
    const currentState = usePlayerStore.getState();
    if (currentState.queueLocked || currentState.transportLocked) return;
    const radio = isRadioContext(currentState.playbackContext);
    if (!radio && currentState.room && !currentState.room.host) return;
    if (!radio && !continuesWithSimilar(currentState)) return;
    if (isLocalTrackId(seedTrackId)) return;
    const startContext = currentState.playbackContext;

    const historyIds = currentState.queue
      .map((track) => track.id)
      .filter((id) => !isLocalTrackId(id));

    const batch = similarBatchSize(currentState.queue.length);
    let items: ApiRadioTrack[];
    let source: RadioSource;
    try {
      if (isWaveContext(currentState.playbackContext)) {
        items = (
          await api.getWave({
            ...this.waveOptions,
            exclude: historyIds.slice(-300),
            k: batch,
          })
        ).items;
        source = "liner";
      } else {
        const response = await api.getRadio(seedTrackId, {
          history: historyIds.slice(-20),
          k: batch,
        });
        items = response.items;
        source = response.source;
      }
    } catch (error) {
      log(
        "yellow",
        "radio",
        `similar tracks fetch failed: ${error instanceof Error ? error.message : String(error)}`,
      );
      return;
    }

    const state = usePlayerStore.getState();
    if (state.queueLocked || state.transportLocked) return;
    if (
      radio
        ? state.playbackContext !== startContext
        : session !== this.host.currentSession()
    )
      return;
    if (!radio && !continuesWithSimilar(state)) return;

    const queuedIds = new Set(state.queue.map((track) => track.id));
    const additions = items
      .map(toClientTrack)
      .filter((track) => !queuedIds.has(track.id) && !isHiddenTrack(track));
    if (additions.length === 0) return;

    const sample = additions
      .slice(0, 3)
      .map((t) => `"${t.title}" by ${t.artists || "Unknown"}`)
      .join(", ");
    log(
      "green",
      "radio",
      `appending ${additions.length} tracks from ${radioSourceLabel(source)} (history=${historyIds.length}): [${sample}]`,
    );
    state.setQueue([...state.queue, ...additions]);
    this.host.onAppended(state);
  }
}

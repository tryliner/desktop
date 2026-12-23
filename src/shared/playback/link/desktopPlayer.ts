import type {
  PlaybackItem,
  PlaybackPosition,
  PlaybackSession,
} from "@/shared/realtime/protocol";
import { isLocalTrackId } from "@/shared/media/local";
import type { Track } from "@/shared/types";
import { playerEngine } from "../engine/playerEngine";
import { playerRuntime } from "../engine/playerRuntime";
import { applySound, soundOf } from "../engine/sound";
import { toVolumeGain, toVolumeLevel } from "../engine/volume";
import { usePlayerStore } from "../store/playerStore";
import {
  contextOf,
  endlessOf,
  keysOf,
  toItem,
  toTrack,
  windowStart,
  WINDOW_SIZE,
} from "./items";
import type {
  LinkedPlayer,
  PlayerCommandMessage,
  PlayerSnapshot,
} from "./playbackLink";

const PRELOAD_WAIT_MS = 5_000;
const SAME_PLACE_MS = 5_000;

export class DesktopPlayer implements LinkedPlayer {
  private offset = 0;
  private made: {
    queue: Track[];
    original: Track[] | null;
    offset: number;
    items: PlaybackItem[];
  } | null = null;

  snapshot(): PlayerSnapshot | null {
    const store = usePlayerStore.getState();
    const { queue, currentIndex, currentTrack } = store;
    if (!currentTrack || !queue[currentIndex]) return null;
    this.offset = windowStart(queue.length, currentIndex, this.offset);
    const original = store.shuffle ? playerEngine.originalOrder() : null;
    const { made, offset } = this;
    if (
      made?.queue !== queue ||
      made.offset !== offset ||
      made.original !== original
    ) {
      const keys = keysOf(queue, original);
      const items = queue
        .slice(offset, offset + WINDOW_SIZE)
        .map((track, index) => toItem(track, keys[index + offset]!));
      this.made = { queue, original, offset, items };
    }
    const live = playerRuntime?.positionFor(currentTrack.id);
    return {
      items: this.made!.items,
      volume: toVolumeLevel(store.volume),
      sound: soundOf(store),
      settling: store.status === "loading",
      state: {
        index: currentIndex - offset,
        positionMs: Math.max(0, Math.round(live ?? store.positionMs)),
        playing: store.status === "playing" || store.status === "loading",
        waiting: store.status === "loading",
        rate: Math.min(4, Math.max(0.25, store.playbackRate)),
        shuffle: store.shuffle,
        repeat: store.repeat,
        endless: endlessOf(store.playbackContext, playerEngine.waveSettings()),
        missing: [],
      },
    };
  }

  resumes(): boolean {
    return usePlayerStore.getState().defaultPlaybackContext === "resume";
  }

  silence(): void {
    playerRuntime?.stop();
  }

  mirror(
    session: PlaybackSession,
    items: PlaybackItem[],
    positionMs: number,
    remote: boolean,
  ): void {
    this.put(session, items, positionMs);
    usePlayerStore
      .getState()
      .setStatus(remote && session.playing ? "playing" : "paused");
  }

  perform(command: PlayerCommandMessage): void {
    const { currentTrack } = usePlayerStore.getState();
    switch (command.type) {
      case "load": {
        return this.load(command.state, command.queue);
      }
      case "play":
        return playerEngine.resume();
      case "pause":
        return playerEngine.pause();
      case "clear":
        return playerEngine.clearQueue();
      case "next":
        if (currentTrack?.id === command.trackId) void playerEngine.skipNext();
        return;
      case "previous":
        if (currentTrack?.id === command.trackId)
          void playerEngine.skipPrevious();
        return;
      case "seek":
        if (currentTrack?.id === command.trackId)
          playerEngine.seek(command.positionMs);
        return;
      case "jump": {
        const index = this.find(command.index, command.trackId);
        if (index >= 0) playerEngine.jumpTo(index);
        return;
      }
      case "remove": {
        const index = this.find(command.index, command.trackId);
        if (index >= 0) playerEngine.removeFromQueue(index);
        return;
      }
      case "move": {
        const from = this.find(command.from, command.trackId);
        if (from >= 0)
          playerEngine.reorderQueue(from, command.to + this.offset);
        return;
      }
      case "shuffle":
        return playerEngine.setShuffle(command.on);
      case "repeat":
        return playerEngine.setRepeat(command.mode);
      case "volume":
        return playerEngine.setVolume(toVolumeGain(command.volume));
      case "sound":
        if (currentTrack?.id === command.trackId) applySound(command.sound);
        return;
      case "put": {
        const track = toTrack(command.item);
        if (command.next) playerEngine.playNext(track);
        else playerEngine.addToQueue(track);
      }
    }
  }

  prime(): void {}

  async prepare(
    item: PlaybackItem,
  ): Promise<"ready" | "unavailable" | "failed"> {
    if (!playerRuntime) return "failed";
    const track = this.known().get(item.track.id) ?? toTrack(item);
    if (isLocalTrackId(track.id)) return "ready";
    await Promise.race([
      playerRuntime.preloadTrack(track),
      new Promise((resolve) => setTimeout(resolve, PRELOAD_WAIT_MS)),
    ]);
    return "ready";
  }

  start(
    session: PlaybackSession,
    items: PlaybackItem[],
    positionMs: number,
  ): void {
    this.put(session, items, positionMs);
    if (session.playing) playerEngine.startCurrent(positionMs);
    else usePlayerStore.getState().setStatus("paused");
  }

  private load(state: PlaybackPosition, items: PlaybackItem[]): void {
    const { currentTrack, status, positionMs } = usePlayerStore.getState();
    const live = playerRuntime?.positionFor(currentTrack?.id ?? "");
    const at = live ?? positionMs;
    const playing = status === "playing" || status === "loading";
    if (
      items[state.index]?.track.id === currentTrack?.id &&
      playing === state.playing &&
      Math.abs(at - state.positionMs) < SAME_PLACE_MS
    ) {
      this.put(state, items, at);
      return playerEngine.extendQueue();
    }
    if (!state.playing) playerRuntime?.stop();
    this.put(state, items, state.positionMs);
    if (state.playing) playerEngine.startCurrent(state.positionMs);
    else usePlayerStore.getState().setStatus("paused");
  }

  private known(): Map<string, Track> {
    return new Map(
      usePlayerStore.getState().queue.map((track) => [track.id, track]),
    );
  }

  private find(at: number, trackId: string): number {
    const { queue } = usePlayerStore.getState();
    const index = at + this.offset;
    return queue[index]?.id === trackId
      ? index
      : queue.findIndex((track) => track.id === trackId);
  }

  private put(
    state: PlaybackPosition,
    items: PlaybackItem[],
    positionMs: number,
  ): void {
    const store = usePlayerStore.getState();
    const same =
      items.length === store.queue.length &&
      items.every(({ track }, index) => track.id === store.queue[index]?.id);
    if (!same) {
      const known = this.known();
      const tracks = items.map(
        (item) => known.get(item.track.id) ?? toTrack(item),
      );
      const original = state.shuffle
        ? items
            .map(({ key }, index) => ({ key, track: tracks[index]! }))
            .sort((a, b) => a.key - b.key)
            .map(({ track }) => track)
        : tracks;
      this.offset = 0;
      playerEngine.adoptQueue(tracks, original);
    }
    const before = endlessOf(
      store.playbackContext,
      playerEngine.waveSettings(),
    );
    if (JSON.stringify(before) !== JSON.stringify(state.endless) || !same) {
      store.setPlaybackContext(contextOf(state.endless));
      store.setPlaybackContextCover(null);
    }
    if (state.endless?.kind === "wave")
      playerEngine.adoptWave(state.endless.style, state.endless.discovery);
    const track = usePlayerStore.getState().queue[state.index] ?? null;
    usePlayerStore.setState({
      currentTrack: track,
      currentIndex: track ? state.index : -1,
      durationMs:
        store.currentTrack?.id === track?.id && store.durationMs
          ? store.durationMs
          : (track?.durationMs ?? 0),
      positionMs,
      shuffle: state.shuffle,
      repeat: state.repeat,
      error: null,
    });
  }
}

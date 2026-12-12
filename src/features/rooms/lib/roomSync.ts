import type { RoomView, TrackRef } from "@/shared/realtime/protocol";
import type { RealtimeClient } from "@/shared/realtime/realtimeClient";
import type { Track } from "@/shared/types/track";

export interface LocalPlayback {
  track: Track | null;
  playing: boolean;
  loading: boolean;
  positionMs: number;
}

export interface RoomSyncDeps {
  room: () => RoomView | null;
  userId: () => string | null;
  local: () => LocalPlayback;
  localTime: (serverTime: number) => number;
  now: () => number;
  request: RealtimeClient["request"];
  load: (track: Track) => void;
  resume: () => void;
  pause: () => void;
  seek: (positionMs: number) => void;
  onError: (error: unknown) => void;
}

export const DRIFT_MS = 2000;
export const SEEK_COOLDOWN_MS = 3000;
export const START_COOLDOWN_MS = 6000;
const END_MARGIN_MS = 1500;
const MAX_ARTISTS = 10;

export function trackRefOf(track: Track): TrackRef | null {
  if (track.id.startsWith("local:")) return null;
  const listed = track.artistList?.length
    ? track.artistList
    : [{ id: track.artistId, name: track.artists }];
  const artists = listed
    .filter((artist) => artist.name)
    .slice(0, MAX_ARTISTS)
    .map(({ id, name }) => (id ? { id, name } : { name }));
  if (artists.length === 0 || !track.title) return null;
  const durationMs = Math.round(track.durationMs);
  return {
    id: track.id,
    title: track.title.slice(0, 300),
    artists,
    durationMs: durationMs >= 1000 ? durationMs : null,
    ...(track.coverUrl.startsWith("https://")
      ? { coverUrl: track.coverUrl }
      : {}),
    ...(track.explicit === undefined ? {} : { explicit: track.explicit }),
  };
}

export function trackOfRef(ref: TrackRef): Track {
  return {
    id: ref.id,
    title: ref.title,
    artists: ref.artists.map((artist) => artist.name).join(", "),
    artistId: ref.artists[0]?.id,
    artistList: ref.artists,
    coverUrl: ref.coverUrl ?? "",
    durationMs: ref.durationMs ?? 0,
    playCount: 0,
    ...(ref.explicit === undefined ? {} : { explicit: ref.explicit }),
  };
}

export function createRoomSync(deps: RoomSyncDeps) {
  let busy = false;
  let applied: string | null = null;
  let seekedAt = -Infinity;
  let started: { trackId: string; at: number } | null = null;

  const positionOf = (room: RoomView) => {
    const { playing, positionMs, serverTime } = room.playback;
    if (!playing) return positionMs;
    return positionMs + Math.max(0, deps.now() - deps.localTime(serverTime));
  };

  const drifted = (positionMs: number, target: number) =>
    Math.abs(positionMs - target) > DRIFT_MS &&
    deps.now() - seekedAt >= SEEK_COOLDOWN_MS;

  const send = (run: () => Promise<unknown>) => {
    busy = true;
    void run()
      .catch(deps.onError)
      .finally(() => {
        busy = false;
      });
  };

  const lead = (room: RoomView, local: LocalPlayback) => {
    if (busy || local.loading || !local.track) return;
    const { durationMs } = local.track;
    if (durationMs > 0 && local.positionMs >= durationMs - END_MARGIN_MS)
      return;
    const ref = trackRefOf(local.track);

    if (!ref || room.current?.track.id !== ref.id) {
      if (!ref || !local.playing) {
        if (room.playback.playing) send(() => deps.request("room.pause", {}));
        return;
      }
      if (
        started?.trackId === ref.id &&
        deps.now() - started.at < START_COOLDOWN_MS
      ) {
        return;
      }
      started = { trackId: ref.id, at: deps.now() };
      send(async () => {
        const { itemId } = await deps.request("room.queue.add", {
          track: ref,
          afterItemId: null,
        });
        await deps.request("room.jump", { itemId });
      });
      return;
    }

    if (local.playing !== room.playback.playing) {
      send(() => deps.request(local.playing ? "room.play" : "room.pause", {}));
      return;
    }

    if (drifted(local.positionMs, positionOf(room))) {
      seekedAt = deps.now();
      const positionMs = Math.max(0, Math.round(local.positionMs));
      send(() => deps.request("room.seek", { positionMs }));
    }
  };

  const follow = (room: RoomView, local: LocalPlayback) => {
    const current = room.current;
    if (!current) return;
    const { playing, serverTime, positionMs } = room.playback;
    const key = `${current.itemId}:${serverTime}:${positionMs}:${playing}`;
    const changed = key !== applied;
    const target = positionOf(room);
    const same = local.track?.id === current.track.id;

    if (!playing) {
      if (!changed) return;
      applied = key;
      if (local.playing) deps.pause();
      if (same && drifted(local.positionMs, target)) deps.seek(target);
      return;
    }

    const duration = current.track.durationMs;
    if (duration !== null && target >= duration - END_MARGIN_MS) return;

    if (!same) {
      if (!changed) return;
      applied = key;
      deps.load(trackOfRef(current.track));
      return;
    }

    if (local.loading) return;
    if (changed) {
      applied = key;
      if (!local.playing) deps.resume();
    } else if (!local.playing) {
      return;
    }
    if (drifted(local.positionMs, target)) {
      seekedAt = deps.now();
      deps.seek(target);
    }
  };

  return function tick() {
    const room = deps.room();
    const userId = deps.userId();
    if (!room || !userId) {
      applied = null;
      started = null;
      return;
    }
    if (room.hostId === userId) lead(room, deps.local());
    else follow(room, deps.local());
  };
}

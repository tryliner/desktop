import type { RoomView, TrackRef } from "@/shared/realtime/protocol";
import type { RealtimeClient } from "@/shared/realtime/realtimeClient";
import type { Track } from "@/shared/types/track";

export interface LocalPlayback {
  track: Track | null;
  playing: boolean;
  loading: boolean;
  positionMs: number;
  upcoming: Track[];
}

export interface RoomSyncDeps {
  room: () => RoomView | null;
  userId: () => string | null;
  local: () => LocalPlayback;
  localTime: (serverTime: number) => number;
  now: () => number;
  request: RealtimeClient["request"];
  load: (track: Track, upcoming: Track[], mirror: boolean) => void;
  cue: (
    track: Track,
    upcoming: Track[],
    positionMs: number,
    mirror: boolean,
  ) => void;
  lock: (locked: boolean) => void;
  setUpcoming: (tracks: Track[]) => void;
  resume: () => void;
  pause: () => void;
  seek: (positionMs: number) => void;
  onError: (error: unknown) => void;
}

export const DRIFT_MS = 2000;
export const SEEK_COOLDOWN_MS = 3000;
export const START_COOLDOWN_MS = 6000;
const END_MARGIN_MS = 1500;
export const SETTLE_MS = 1500;
const FINISHING_MS = 4000;
const MAX_ARTISTS = 10;
export const SHARED_QUEUE = 20;
export const QUEUE_QUIET_MS = 700;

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

const sameIds = (a: { id: string }[], b: { id: string }[]) =>
  a.length === b.length && a.every((entry, index) => entry.id === b[index]!.id);

export function mayControl(room: RoomView, userId: string): boolean {
  if (room.hostId === userId) return true;
  const member = room.members.find((entry) => entry.userId === userId);
  if (!member || member.control === "forbidden") return false;
  return (
    member.control === "granted" || room.settings.controlMode === "members"
  );
}

const keyOf = ({ current, playback }: RoomView) =>
  current
    ? `${current.itemId}:${playback.serverTime}:${playback.positionMs}:${playback.playing}`
    : "";

const finishing = ({ track, playing, positionMs }: LocalPlayback) =>
  playing &&
  !!track &&
  track.durationMs > 0 &&
  track.durationMs - positionMs < FINISHING_MS;

interface Seen {
  trackId: string | undefined;
  playing: boolean;
  positionMs: number;
  finishing: boolean;
  at: number;
}

type Action = "play" | "pause" | "seek" | "track";

export function createRoomSync(deps: RoomSyncDeps) {
  let roomId: string | null = null;
  let busy = false;
  let sharing = false;
  let own = 0;
  let applied: string | null = null;
  let seen: Seen | null = null;
  let quietUntil = -Infinity;
  let seekedAt = -Infinity;
  let started: { trackId: string; at: number } | null = null;
  let shown: RoomView["queue"] | null = null;
  let queueSignature = "";
  let queueChangedAt = 0;

  const reset = (next: string | null) => {
    roomId = next;
    own = 0;
    applied = null;
    seen = null;
    started = null;
    shown = null;
    queueSignature = "";
    quietUntil = -Infinity;
    seekedAt = -Infinity;
  };

  const positionOf = (room: RoomView) => {
    const { playing, positionMs, serverTime } = room.playback;
    if (!playing) return positionMs;
    const elapsed = Math.max(0, deps.now() - deps.localTime(serverTime));
    return positionMs + elapsed * (room.playback.speedPitch?.playbackRate ?? 1);
  };

  const apart = (positionMs: number, target: number) =>
    Math.abs(positionMs - target) > DRIFT_MS;

  const drifted = (positionMs: number, target: number) =>
    apart(positionMs, target) && deps.now() - seekedAt >= SEEK_COOLDOWN_MS;

  const note = ({ version }: { version: number }) => {
    own = Math.max(own, version);
  };

  const send = (run: () => Promise<{ version: number }>) => {
    busy = true;
    void run()
      .then(note)
      .catch(deps.onError)
      .finally(() => {
        busy = false;
      });
  };

  const settle = () => {
    quietUntil = deps.now() + SETTLE_MS;
  };

  const start = (room: RoomView, ref: TrackRef) => {
    if (
      started?.trackId === ref.id &&
      deps.now() - started.at < START_COOLDOWN_MS
    ) {
      return;
    }
    started = { trackId: ref.id, at: deps.now() };
    const queued = room.queue.find((item) => item.track.id === ref.id);
    send(async () => {
      const { itemId } =
        queued ??
        (await deps.request("room.queue.add", {
          track: ref,
          afterItemId: null,
        }));
      return deps.request("room.jump", { itemId });
    });
  };

  const seekRoom = (local: LocalPlayback) => {
    const positionMs = Math.max(0, Math.round(local.positionMs));
    send(() => deps.request("room.seek", { positionMs }));
  };

  const lead = (room: RoomView, local: LocalPlayback) => {
    if (!local.track) return;
    const { durationMs } = local.track;
    if (durationMs > 0 && local.positionMs >= durationMs - END_MARGIN_MS)
      return;
    const ref = trackRefOf(local.track);

    if (!ref || room.current?.track.id !== ref.id) {
      if (!ref || !local.playing) {
        if (room.playback.playing) send(() => deps.request("room.pause", {}));
        return;
      }
      start(room, ref);
      return;
    }

    if (local.playing !== room.playback.playing) {
      send(() => deps.request(local.playing ? "room.play" : "room.pause", {}));
      return;
    }

    if (drifted(local.positionMs, positionOf(room))) {
      seekedAt = deps.now();
      seekRoom(local);
    }
  };

  const share = (room: RoomView, local: LocalPlayback) => {
    if (sharing || busy || room.version < own || !local.track) return;
    if (room.current?.track.id !== local.track.id) return;
    const wanted = local.upcoming
      .map(trackRefOf)
      .filter((ref): ref is TrackRef => ref !== null)
      .slice(0, SHARED_QUEUE);
    const queued = room.queue;
    const tracks = queued.map((item) => item.track);
    if (sameIds(wanted, tracks)) return;

    let cursor = 0;
    const kept = wanted.map((track) => {
      const at = queued.findIndex(
        (item, index) => index >= cursor && item.track.id === track.id,
      );
      if (at < 0) return null;
      cursor = at + 1;
      return queued[at]!.itemId;
    });

    sharing = true;
    const publish = async () => {
      for (const { itemId } of queued) {
        if (kept.includes(itemId)) continue;
        note(await deps.request("room.queue.remove", { itemId }));
      }
      let afterItemId: string | null = null;
      for (const [index, track] of wanted.entries()) {
        const existing: string | null = kept[index]!;
        if (existing) {
          afterItemId = existing;
          continue;
        }
        const added: { itemId: string; version: number } = await deps.request(
          "room.queue.add",
          { track, afterItemId },
        );
        note(added);
        afterItemId = added.itemId;
      }
    };
    void publish()
      .catch(deps.onError)
      .finally(() => {
        sharing = false;
      });
  };

  const settledQueue = (room: RoomView) => {
    const signature = room.queue.map((item) => item.itemId).join();
    if (signature !== queueSignature) {
      queueSignature = signature;
      queueChangedAt = deps.now();
    }
    if (!shown || deps.now() - queueChangedAt >= QUEUE_QUIET_MS) {
      shown = room.queue;
    }
    return shown.filter((item) => item.itemId !== room.current?.itemId);
  };

  const follow = (
    room: RoomView,
    local: LocalPlayback,
    mirror: boolean,
    queue: RoomView["queue"] = room.queue,
  ) => {
    const current = room.current;
    if (!current) return;
    const { playing, serverTime, positionMs } = room.playback;
    const key = `${current.itemId}:${serverTime}:${positionMs}:${playing}`;
    const changed = key !== applied;
    const target = positionOf(room);
    const same = local.track?.id === current.track.id;
    const upcoming = queue.map((item) => trackOfRef(item.track));
    const movingOn = !same && local.upcoming[0]?.id === current.track.id;
    if (mirror) deps.lock(same || movingOn);

    if (finishing(local) && (movingOn || !playing)) return;

    if (mirror && same && !sameIds(local.upcoming, upcoming)) {
      deps.setUpcoming(upcoming);
      settle();
    }

    if (!playing) {
      if (!changed) return;
      applied = key;
      if (!same) {
        deps.cue(trackOfRef(current.track), upcoming, target, mirror);
        settle();
        return;
      }
      if (local.playing) {
        deps.pause();
        settle();
      }
      if (apart(local.positionMs, target)) {
        deps.seek(target);
        settle();
      }
      return;
    }

    const duration = current.track.durationMs;
    if (duration !== null && target >= duration - END_MARGIN_MS) return;

    if (!same) {
      if (!changed) return;
      applied = key;
      deps.load(trackOfRef(current.track), upcoming, mirror);
      settle();
      return;
    }

    if (local.loading) return;
    if (changed) {
      applied = key;
      if (!local.playing) {
        deps.resume();
        settle();
      }
    } else if (!local.playing) {
      return;
    }
    if (
      changed
        ? apart(local.positionMs, target)
        : drifted(local.positionMs, target)
    ) {
      seekedAt = deps.now();
      deps.seek(target);
      settle();
    }
  };

  const actionOf = (room: RoomView, local: LocalPlayback): Action | null => {
    if (!seen || !local.track || deps.now() < quietUntil) return null;
    if (local.track.id !== seen.trackId) {
      if (seen.finishing || local.track.id === room.current?.track.id)
        return null;
      return "track";
    }
    if (local.track.id !== room.current?.track.id) return null;
    if (
      local.playing !== seen.playing &&
      local.playing !== room.playback.playing
    ) {
      if (seen.finishing) return null;
      return local.playing ? "play" : "pause";
    }
    const rate = room.playback.speedPitch?.playbackRate ?? 1;
    const expected =
      seen.positionMs + (seen.playing ? (deps.now() - seen.at) * rate : 0);
    return apart(local.positionMs, expected) &&
      apart(local.positionMs, positionOf(room))
      ? "seek"
      : null;
  };

  const act = (action: Action, room: RoomView, local: LocalPlayback) => {
    if (action === "seek") return seekRoom(local);
    if (action === "track") {
      const ref = local.track && trackRefOf(local.track);
      if (ref) start(room, ref);
      return;
    }
    send(() =>
      deps.request(action === "play" ? "room.play" : "room.pause", {}),
    );
  };

  const remember = (local: LocalPlayback) => {
    seen = {
      trackId: local.track?.id,
      playing: local.playing,
      positionMs: local.positionMs,
      finishing: finishing(local),
      at: deps.now(),
    };
  };

  const host = (room: RoomView, local: LocalPlayback) => {
    if (busy || local.loading || room.version < own) return;
    const key = keyOf(room);
    const remote = applied !== null && key !== applied && room.version > own;
    if (remote && room.current) return follow(room, local, false);
    applied = key;
    lead(room, local);
    share(room, local);
  };

  const guest = (room: RoomView, local: LocalPlayback) => {
    const queue = settledQueue(room);
    if (busy || local.loading || room.version < own) return;
    const action = actionOf(room, local);
    if (action) act(action, room, local);
    else follow(room, local, true, queue);
    remember(local);
  };

  return function tick() {
    const room = deps.room();
    const userId = deps.userId();
    if (!room || !userId) {
      deps.lock(false);
      return reset(null);
    }
    if (room.id !== roomId) reset(room.id);
    const local = deps.local();
    if (room.hostId === userId) {
      deps.lock(false);
      return host(room, local);
    }
    if (mayControl(room, userId)) return guest(room, local);
    seen = null;
    follow(room, local, true, settledQueue(room));
  };
}

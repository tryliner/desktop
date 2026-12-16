import type { RoomView, TrackRef } from "@/shared/realtime/protocol";
import {
  RealtimeError,
  type RealtimeClient,
} from "@/shared/realtime/realtimeClient";
import type { Track } from "@/shared/types/track";
import { publishQueue } from "./publishQueue";

export interface LocalPlayback {
  track: Track | null;
  playing: boolean;
  loading: boolean;
  positionMs: number;
  upcoming: Track[];
  localSeek: number;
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
  correctRate: (factor: number) => void;
  onError: (error: unknown) => void;
}

export const DRIFT_MS = 3000;
const START_CORRECTING_MS = 120;
const IN_SYNC_MS = 50;
const MAX_CORRECTION = 0.06;
const TAPER_MS = 10_000;
const RAMP_STEP_MS = 500;
const MAX_STEP = 0.02;
export const SEEK_COOLDOWN_MS = 3000;
export const START_COOLDOWN_MS = 6000;
const END_MARGIN_MS = 1500;
export const SETTLE_MS = 1500;
const FINISHING_MS = 4000;
const MAX_ARTISTS = 10;
export const SHARED_QUEUE = 500;
const LEGACY_QUEUE = 20;
export const QUEUE_QUIET_MS = 700;

export function trackRefOf(track: Track): TrackRef | null {
  if (
    track.id.startsWith("local:") ||
    !/^[A-Za-z0-9_:.-]{1,128}$/.test(track.id)
  )
    return null;
  const listed = track.artistList?.length
    ? track.artistList
    : [{ id: track.artistId, name: track.artists }];
  const artists = listed
    .filter((artist) => artist.name.trim())
    .slice(0, MAX_ARTISTS)
    .map(({ id, name }) => ({
      ...(id?.trim() ? { id: id.trim().slice(0, 128) } : {}),
      name: name.trim().slice(0, 200),
    }));
  if (artists.length === 0 || !track.title.trim()) return null;
  const durationMs = Math.round(track.durationMs);
  return {
    id: track.id,
    title: track.title.trim().slice(0, 300),
    artists,
    durationMs:
      durationMs >= 1000 && durationMs <= 21_600_000 ? durationMs : null,
    ...(track.coverUrl.startsWith("https://") && track.coverUrl.length <= 2048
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

function sharedTracks(upcoming: Track[], limit: number) {
  const tracks: TrackRef[] = [];
  for (const entry of upcoming) {
    const ref = trackRefOf(entry);
    if (ref) tracks.push(ref);
    if (tracks.length === limit) break;
  }
  return tracks;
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

type Playback = RoomView["playback"];

const samePlayback = (a: Playback | null, b: Playback) =>
  a?.itemId === b.itemId &&
  a.serverTime === b.serverTime &&
  a.positionMs === b.positionMs &&
  a.playing === b.playing;

// A new timestamp alone can be a speed change or a refreshed snapshot.
// Only a discontinuity in the server timeline represents a seek.
function jumped(a: Playback | null, b: Playback): boolean {
  if (!a) return false;
  if (a.itemId !== b.itemId) return true;
  const elapsed = a.playing ? Math.max(0, b.serverTime - a.serverTime) : 0;
  const expected = a.positionMs + elapsed * (a.speedPitch?.playbackRate ?? 1);
  return Math.abs(b.positionMs - expected) > START_CORRECTING_MS;
}

const finishing = ({ track, playing, positionMs }: LocalPlayback) =>
  playing &&
  !!track &&
  track.durationMs > 0 &&
  track.durationMs - positionMs < FINISHING_MS;

interface Seen {
  trackId: string | undefined;
  playing: boolean;
  localSeek: number;
  finishing: boolean;
}

type Action = "play" | "pause" | "seek" | "track";

export function createRoomSync(deps: RoomSyncDeps) {
  let roomId: string | null = null;
  let busy = false;
  let sharing = false;
  let legacy = false;
  let generation = 0;
  let own = 0;
  let applied: Playback | null = null;
  let correction = 1;
  let nextCorrection = 1;
  let correctedAt = 0;
  let seen: Seen | null = null;
  let quietUntil = -Infinity;
  let seekedAt = -Infinity;
  let started: { trackId: string; at: number } | null = null;
  let shown: RoomView["queue"] | null = null;
  let queueSignature = "";
  let queueChangedAt = 0;

  const reset = (next: string | null) => {
    roomId = next;
    generation++;
    sharing = false;
    busy = false;
    legacy = false;
    own = 0;
    applied = null;
    correction = 1;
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

  const align = (room: RoomView, local: LocalPlayback, jump: boolean) => {
    const target = positionOf(room);
    const delta = target - local.positionMs;
    const distance = Math.abs(delta);
    if (!Number.isFinite(delta) || distance <= IN_SYNC_MS) return;
    if (jump || distance > DRIFT_MS || !room.playback.playing) {
      if (!jump && deps.now() - seekedAt < SEEK_COOLDOWN_MS) return;
      seekedAt = deps.now();
      deps.seek(target);
      settle();
      return;
    }
    if (!local.playing || (correction === 1 && distance <= START_CORRECTING_MS))
      return;
    // Relative to the shared rate, never the last corrected audio rate.
    // Taper near the target; hysteresis keeps clock jitter from toggling DSP.
    const rate = room.playback.speedPitch?.playbackRate ?? 1;
    const offset = delta / (TAPER_MS * rate);
    const wanted =
      1 + Math.max(-MAX_CORRECTION, Math.min(MAX_CORRECTION, offset));
    // Ramp in over three 500 ms ticks. A burst of room updates must not
    // accelerate the ramp, and a stalled timer must not cause a large step.
    const elapsed =
      correction === 1 ? RAMP_STEP_MS : Math.max(0, deps.now() - correctedAt);
    const step = MAX_STEP * Math.min(1, elapsed / RAMP_STEP_MS);
    nextCorrection =
      correction + Math.max(-step, Math.min(step, wanted - correction));
  };

  const note = ({ version }: { version: number }) => {
    own = Math.max(own, version);
  };

  const send = (run: () => Promise<{ version: number }>) => {
    const session = generation;
    busy = true;
    void run()
      .then((result) => {
        if (generation === session) note(result);
      })
      .catch(deps.onError)
      .finally(() => {
        if (generation === session) busy = false;
      });
  };

  const settle = () => {
    quietUntil = deps.now() + SETTLE_MS;
  };

  // An old server reports unknown_type; never retry a rejection or timeout as
  // individual writes. The next tick can reconcile from the latest room state.
  const batch = async (
    room: RoomView,
    tracks: TrackRef[],
    playFirst: boolean,
  ) => {
    const session = generation;
    const currentId = playFirst ? tracks[0]?.id : room.current?.track.id;
    const active = () =>
      session === generation &&
      deps.room()?.id === room.id &&
      deps.userId() === room.hostId &&
      deps.local().track?.id === currentId;
    try {
      return await publishQueue(deps.request, room, tracks, playFirst, active);
    } catch (error) {
      if (!active()) return { version: room.version };
      if (!(error instanceof RealtimeError && error.code === "unknown_type")) {
        throw error;
      }
      legacy = true;
      return null;
    }
  };

  const start = (room: RoomView, ref: TrackRef, upcoming?: Track[]) => {
    if (
      started?.trackId === ref.id &&
      deps.now() - started.at < START_COOLDOWN_MS
    ) {
      return;
    }
    started = { trackId: ref.id, at: deps.now() };
    const queued = room.queue.find((item) => item.track.id === ref.id);
    const session = generation;
    send(async () => {
      if (
        !queued &&
        !legacy &&
        upcoming &&
        (upcoming.length || room.queue.length)
      ) {
        const result = await batch(
          room,
          [ref, ...sharedTracks(upcoming, SHARED_QUEUE)],
          true,
        );
        if (result) return result;
      }
      const { itemId } =
        queued ??
        (await deps.request("room.queue.add", {
          track: ref,
          afterItemId: null,
        }));
      if (session !== generation) return { version: room.version };
      return deps.request("room.jump", { itemId });
    });
  };

  const seekRoom = (local: LocalPlayback) => {
    const positionMs = Math.max(0, Math.round(local.positionMs));
    send(() => deps.request("room.seek", { positionMs }));
  };

  const lead = (room: RoomView, local: LocalPlayback, initial: boolean) => {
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
      start(room, ref, local.upcoming);
      return;
    }

    if (local.playing !== room.playback.playing) {
      send(() => deps.request(local.playing ? "room.play" : "room.pause", {}));
      return;
    }

    // Only an explicit local seek should move everybody after initial sync.
    if (
      (seen?.trackId === local.track.id &&
        seen.localSeek !== local.localSeek) ||
      (initial && Math.abs(positionOf(room) - local.positionMs) > DRIFT_MS)
    ) {
      seekRoom(local);
    } else if (local.playing) {
      align(room, local, false);
    }
  };

  const share = (room: RoomView, local: LocalPlayback) => {
    if (sharing || busy || room.version < own || !local.track) return;
    if (room.current?.track.id !== local.track.id) return;
    const wanted = sharedTracks(
      local.upcoming,
      legacy ? LEGACY_QUEUE : SHARED_QUEUE,
    );
    const queued = room.queue;
    const tracks = queued.map((item) => item.track);
    if (sameIds(wanted, tracks)) return;

    const session = generation;
    if (!legacy) {
      sharing = true;
      void batch(room, wanted, false)
        .then((result) => {
          if (result && session === generation) note(result);
        })
        .catch(deps.onError)
        .finally(() => {
          if (session === generation) sharing = false;
        });
      return;
    }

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
        const removed = await deps.request("room.queue.remove", { itemId });
        if (session !== generation) return;
        note(removed);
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
        if (session !== generation) return;
        note(added);
        afterItemId = added.itemId;
      }
    };
    void publish()
      .catch(deps.onError)
      .finally(() => {
        if (session === generation) sharing = false;
      });
  };

  const settledQueue = (room: RoomView) => {
    const signature = room.queue.map((item) => item.itemId).join();
    if (signature !== queueSignature) {
      queueSignature = signature;
      queueChangedAt = deps.now();
    }
    if (
      room.queueComplete ||
      !shown ||
      deps.now() - queueChangedAt >= QUEUE_QUIET_MS
    ) {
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
    const { playing } = room.playback;
    const changed = !samePlayback(applied, room.playback);
    const jump = changed && jumped(applied, room.playback);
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
      applied = room.playback;
      if (!same) {
        deps.cue(trackOfRef(current.track), upcoming, target, mirror);
        settle();
        return;
      }
      if (local.playing) {
        deps.pause();
        settle();
      }
      align(room, local, true);
      return;
    }

    const duration = current.track.durationMs;
    if (duration !== null && target >= duration - END_MARGIN_MS) return;

    if (!same) {
      if (!changed) return;
      applied = room.playback;
      deps.load(trackOfRef(current.track), upcoming, mirror);
      settle();
      return;
    }

    if (local.loading) return;
    if (changed) {
      applied = room.playback;
      if (!local.playing) {
        deps.resume();
        settle();
      }
    } else if (!local.playing) {
      return;
    }
    align(room, local, jump);
  };

  const actionOf = (room: RoomView, local: LocalPlayback): Action | null => {
    if (!seen || !local.track) return null;
    if (
      local.track.id === seen.trackId &&
      local.track.id === room.current?.track.id &&
      local.localSeek !== seen.localSeek
    )
      return "seek";
    if (deps.now() < quietUntil) return null;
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
    return null;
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
      localSeek: local.localSeek,
      finishing: finishing(local),
    };
  };

  const host = (room: RoomView, local: LocalPlayback) => {
    if (busy || local.loading || room.version < own) return;
    const initial = applied?.itemId !== room.playback.itemId;
    const remote =
      applied !== null &&
      !samePlayback(applied, room.playback) &&
      room.version > own;
    if (remote && room.current) follow(room, local, false);
    else {
      applied = room.playback;
      lead(room, local, initial);
      share(room, local);
    }
    remember(local);
  };

  const guest = (room: RoomView, local: LocalPlayback) => {
    const queue = settledQueue(room);
    if (busy || local.loading || room.version < own) return;
    const action = actionOf(room, local);
    if (action) act(action, room, local);
    else follow(room, local, true, queue);
    remember(local);
  };

  const sync = () => {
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

  return function tick() {
    nextCorrection = 1;
    sync();
    // Every early exit (loading, room exit, track switch, pause, etc.) restores
    // the nominal rate unless this tick explicitly requested a correction.
    correctedAt = deps.now();
    correction = nextCorrection;
    deps.correctRate(correction);
  };
}

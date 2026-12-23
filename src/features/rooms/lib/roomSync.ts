import type { RoomView, TrackRef } from "@/shared/realtime/protocol";
import type { RealtimeClient } from "@/shared/realtime/realtimeClient";
import { keyed, mergeQueues } from "./mergeQueue";
import { publishQueue } from "./publishQueue";
import { mayControl } from "./roomRights";

export interface RoomIntents {
  play: number;
  track: number;
  seek: number;
}

export interface LocalPlayback<T> {
  track: T | null;
  durationMs: number;
  playing: boolean;
  loading: boolean;
  failed: boolean;
  positionMs: number;
  upcoming: T[];
  intents: RoomIntents;
}

export type RoomMode = "away" | "shown" | "live";

export interface RoomSyncDeps<T extends { id: string }> {
  room: () => RoomView | null;
  userId: () => string | null;
  mode: () => RoomMode;
  local: () => LocalPlayback<T>;
  refOf: (track: T) => TrackRef | null;
  trackOf: (ref: TrackRef) => T;
  localTime: (serverTime: number) => number;
  now: () => number;
  request: RealtimeClient["request"];
  load: (
    track: T,
    upcoming: T[],
    positionMs: number,
    controls: boolean,
  ) => void;
  show: (track: T, upcoming: T[], positionMs: number) => void;
  lock: (locked: boolean) => void;
  setUpcoming: (tracks: T[]) => void;
  resume: () => void;
  pause: () => void;
  seek: (positionMs: number) => void;
  correctRate: (factor: number) => void;
  later: (delayMs: number) => void;
  alone: () => void;
  onError: (error: unknown) => void;
}

export const DRIFT_MS = 3000;
const START_CORRECTING_MS = 120;
const IN_SYNC_MS = 50;
const LATE_MS = 250;
const EARLY_MS = 20;
const MAX_CORRECTION = 0.06;
const TAPER_MS = 10_000;
const RAMP_STEP_MS = 500;
const MAX_STEP = 0.02;
export const SEEK_COOLDOWN_MS = 3000;
const END_MARGIN_MS = 1500;
const FINISHING_MS = 4000;
const MAX_ATTEMPTS = 5;
export const SHARED_QUEUE = 500;

type Playback = RoomView["playback"];
type Action = "track" | "stop" | "seek" | "play" | "pause";
type Intent = Action | "wait";

const REFUSED = new Set([
  "not_host",
  "forbidden",
  "not_in_room",
  "unknown_type",
]);
const OFFLINE = new Set(["closed", "timeout"]);

const codeOf = (error: unknown) =>
  (error as { code?: string } | null)?.code ?? "";

const samePlayback = (a: Playback | null, b: Playback) =>
  a?.itemId === b.itemId &&
  a.serverTime === b.serverTime &&
  a.positionMs === b.positionMs &&
  a.playing === b.playing;

function jumped(a: Playback | null, b: Playback): boolean {
  if (!a) return true;
  if (a.itemId !== b.itemId) return true;
  const elapsed = a.playing ? Math.max(0, b.serverTime - a.serverTime) : 0;
  const expected = a.positionMs + elapsed * (a.speedPitch?.playbackRate ?? 1);
  return Math.abs(b.positionMs - expected) > START_CORRECTING_MS;
}

const sameList = (a: string[], b: string[]) =>
  a.length === b.length && a.every((entry, index) => entry === b[index]);

export function createRoomSync<T extends { id: string }>(
  deps: RoomSyncDeps<T>,
) {
  let roomId: string | null = null;
  let mode: RoomMode | null = null;
  let generation = 0;
  let busy = false;
  let own = 0;
  let expecting = false;
  let attempts = 0;
  let applied: Playback | null = null;
  let seen: RoomIntents | null = null;
  let base: string[] | null = null;
  let fresh = false;
  let apart = false;
  let correction = 1;
  let nextCorrection = 1;
  let correctedAt = 0;
  let seekedAt = -Infinity;
  let measured: string | null = null;

  const restart = () => {
    generation++;
    busy = false;
    own = 0;
    expecting = false;
    attempts = 0;
    applied = null;
    base = null;
    fresh = true;
    apart = false;
    correction = 1;
    seekedAt = -Infinity;
    measured = null;
  };

  const rateOf = (room: RoomView) =>
    room.playback.speedPitch?.playbackRate ?? 1;

  const positionOf = (room: RoomView) => {
    const { playing, positionMs, serverTime } = room.playback;
    if (!playing) return positionMs;
    const elapsed = Math.max(0, deps.now() - deps.localTime(serverTime));
    return positionMs + elapsed * rateOf(room);
  };

  const listOf = (room: RoomView) => room.queue.map((item) => item.track);

  const shareable = (tracks: T[]) => {
    const refs: TrackRef[] = [];
    for (const track of tracks) {
      const ref = deps.refOf(track);
      if (ref) refs.push(ref);
      if (refs.length === SHARED_QUEUE) break;
    }
    return refs;
  };

  const localized = (refs: TrackRef[], local: LocalPlayback<T>) => {
    const known = new Map(local.upcoming.map((track) => [track.id, track]));
    return refs.map((ref) => known.get(ref.id) ?? deps.trackOf(ref));
  };

  const align = (room: RoomView, local: LocalPlayback<T>, jump: boolean) => {
    const target = positionOf(room);
    const delta = target - local.positionMs;
    const distance = Math.abs(delta);
    const late = fresh && delta > LATE_MS;
    fresh = false;
    if (!Number.isFinite(delta) || distance <= IN_SYNC_MS) return;
    if (jump || late || distance > DRIFT_MS || !room.playback.playing) {
      if (!jump && !late && deps.now() - seekedAt < SEEK_COOLDOWN_MS) return;
      seekedAt = deps.now();
      deps.seek(target);
      return;
    }
    if (!local.playing || (correction === 1 && distance <= START_CORRECTING_MS))
      return;
    const offset = delta / (TAPER_MS * rateOf(room));
    const wanted =
      1 + Math.max(-MAX_CORRECTION, Math.min(MAX_CORRECTION, offset));
    const elapsed =
      correction === 1 ? RAMP_STEP_MS : Math.max(0, deps.now() - correctedAt);
    const step = MAX_STEP * Math.min(1, elapsed / RAMP_STEP_MS);
    nextCorrection =
      correction + Math.max(-step, Math.min(step, wanted - correction));
  };

  const send = (
    run: () => Promise<{ version: number }>,
    failed: (code: string) => void,
  ) => {
    const session = generation;
    busy = true;
    void run()
      .then(({ version }) => {
        if (session !== generation) return;
        own = Math.max(own, version);
        expecting = true;
        attempts = 0;
      })
      .catch((error: unknown) => {
        if (session !== generation) return;
        const code = codeOf(error);
        if (!OFFLINE.has(code)) {
          attempts++;
          deps.onError(error);
        }
        failed(code);
      })
      .finally(() => {
        if (session === generation) busy = false;
      });
  };

  const upload = (
    room: RoomView,
    tracks: TrackRef[],
    first?: { positionMs: number; playing: boolean },
  ) => {
    const session = generation;
    return publishQueue(
      deps.request,
      room,
      tracks,
      first,
      () => session === generation && deps.room()?.id === room.id,
    );
  };

  const lead = (
    room: RoomView,
    local: LocalPlayback<T>,
    ref: TrackRef,
  ): Promise<{ version: number }> => {
    const positionMs = Math.max(0, Math.round(local.positionMs));
    const upcoming = shareable(local.upcoming);
    const queued = room.queue.findIndex(({ track }) => track.id === ref.id);
    const rest = room.queue.slice(queued + 1).map(({ track }) => track.id);
    if (
      queued >= 0 &&
      (local.playing || local.failed) &&
      sameList(
        rest,
        upcoming.map(({ id }) => id),
      )
    ) {
      return deps.request("room.jump", {
        itemId: room.queue[queued]!.itemId,
        dropSkipped: true,
        positionMs,
      });
    }
    return upload(room, [ref, ...upcoming], {
      positionMs,
      playing: local.playing || local.failed,
    });
  };

  const intentOf = (
    room: RoomView,
    local: LocalPlayback<T>,
    before: RoomIntents,
  ): Intent | null => {
    const { intents, track } = local;
    if (intents.track !== before.track) return track ? "track" : "stop";
    const toggled = intents.play !== before.play;
    const same = !!track && track.id === room.current?.track.id;
    if (!same) {
      if (!toggled || !track) return null;
      if (track.id === room.queue[0]?.track.id) return "wait";
      return local.playing ? "track" : null;
    }
    if (toggled && local.playing !== room.playback.playing)
      return local.playing ? "play" : "pause";
    return intents.seek !== before.seek ? "seek" : null;
  };

  const act = (action: Action, room: RoomView, local: LocalPlayback<T>) => {
    const before = seen;
    const failed = (code: string) => {
      if (!REFUSED.has(code) && attempts < MAX_ATTEMPTS) {
        seen = before;
        return;
      }
      attempts = 0;
      applied = null;
      base = null;
    };
    seen = { ...local.intents };
    if (action === "track") {
      const ref = local.track && deps.refOf(local.track);
      if (!ref) {
        if (!apart) deps.alone();
        apart = true;
        if (room.playback.playing)
          send(() => deps.request("room.pause", {}), failed);
        return;
      }
      apart = false;
      base = shareable(local.upcoming).map(({ id }) => id);
      return send(() => lead(room, local, ref), failed);
    }
    if (action === "stop") {
      if (!room.current) return;
      return send(() => deps.request("room.skip", {}), failed);
    }
    if (action === "seek") {
      const positionMs = Math.max(0, Math.round(local.positionMs));
      return send(() => deps.request("room.seek", { positionMs }), failed);
    }
    send(
      () => deps.request(action === "play" ? "room.play" : "room.pause", {}),
      failed,
    );
  };

  const follow = (
    room: RoomView,
    local: LocalPlayback<T>,
    controls: boolean,
  ) => {
    const { current } = room;
    const { playing } = room.playback;
    const changed = !samePlayback(applied, room.playback);
    if (apart && !playing) {
      applied = room.playback;
      return;
    }
    apart = false;
    const mine = changed && expecting;
    if (changed) expecting = false;
    const jump =
      changed && applied !== null && !mine && jumped(applied, room.playback);
    if (!current) {
      if (changed && (local.playing || local.loading)) deps.pause();
      applied = room.playback;
      return;
    }
    const target = positionOf(room);
    const { durationMs } = current.track;
    const ending = durationMs !== null && target >= durationMs - END_MARGIN_MS;
    const same = local.track?.id === current.track.id;
    const movingOn = !same && local.upcoming[0]?.id === current.track.id;
    const finishing =
      local.playing &&
      local.durationMs > 0 &&
      local.durationMs - local.positionMs < FINISHING_MS;
    if (finishing && movingOn) return;

    if (!playing) {
      if (!changed || (finishing && ending)) return;
      applied = room.playback;
      if (!same) {
        base = null;
        deps.show(
          deps.trackOf(current.track),
          localized(listOf(room), local),
          target,
        );
        return;
      }
      if (local.playing || local.loading) deps.pause();
      if (!local.loading) align(room, local, true);
      return;
    }

    if (ending) return;
    if (!same) {
      if (!changed) return;
      applied = room.playback;
      base = null;
      fresh = true;
      deps.load(
        deps.trackOf(current.track),
        localized(listOf(room), local),
        target,
        controls,
      );
      return;
    }
    if (local.loading || (local.failed && !changed)) return;
    const early = deps.localTime(room.playback.serverTime) - deps.now();
    if (changed && !local.playing && early > EARLY_MS) {
      if (Math.abs(target - local.positionMs) > IN_SYNC_MS) deps.seek(target);
      deps.later(early);
      return;
    }
    if (changed) {
      applied = room.playback;
      if (!local.playing) {
        fresh = true;
        deps.seek(target);
        deps.resume();
        return;
      }
    } else if (!local.playing) {
      return;
    }
    align(room, local, jump);
  };

  const share = (
    room: RoomView,
    local: LocalPlayback<T>,
    controls: boolean,
  ) => {
    if (!local.track || room.current?.track.id !== local.track.id) return;
    const wanted = shareable(local.upcoming);
    const mine = wanted.map(({ id }) => id);
    const queued = listOf(room);
    const theirs = queued.map(({ id }) => id);
    if (sameList(mine, theirs)) {
      base = theirs;
      return;
    }
    if (!controls || base === null || sameList(mine, base)) {
      base = theirs;
      deps.setUpcoming(localized(queued, local));
      return;
    }
    if (sameList(theirs, base)) {
      send(
        () => upload(room, wanted),
        (code) => {
          if (!REFUSED.has(code) && attempts < MAX_ATTEMPTS) return;
          attempts = 0;
          base = null;
        },
      );
      return;
    }
    const refs = new Map<string, TrackRef>();
    const theirKeys = keyed(theirs);
    const myKeys = keyed(mine);
    myKeys.forEach((key, index) => refs.set(key, wanted[index]!));
    theirKeys.forEach((key, index) => refs.set(key, queued[index]!));
    const merged = mergeQueues(keyed(base), myKeys, theirKeys);
    base = theirs;
    deps.setUpcoming(
      localized(
        merged.map((key) => refs.get(key)!),
        local,
      ),
    );
  };

  const measure = (room: RoomView, local: LocalPlayback<T>) => {
    const { current } = room;
    if (
      !current ||
      current.track.durationMs !== null ||
      measured === current.itemId ||
      local.track?.id !== current.track.id ||
      !local.playing ||
      local.durationMs < 1000
    )
      return;
    const { itemId } = current;
    measured = itemId;
    const durationMs = Math.round(local.durationMs);
    void deps
      .request("room.duration", { itemId, durationMs })
      .catch(deps.onError);
  };

  const display = (room: RoomView, local: LocalPlayback<T>) => {
    if (!room.current) return;
    if (
      local.track?.id === room.current.track.id &&
      !local.playing &&
      !local.loading &&
      sameList(
        shareable(local.upcoming).map(({ id }) => id),
        listOf(room).map(({ id }) => id),
      )
    )
      return;
    deps.show(
      deps.trackOf(room.current.track),
      localized(listOf(room), local),
      positionOf(room),
    );
  };

  const live = (
    room: RoomView,
    local: LocalPlayback<T>,
    controls: boolean,
    host: boolean,
  ) => {
    if (busy || room.version < own) return;
    if (seen === null) {
      if (host && !room.current && local.track) {
        if (local.loading) return;
        return act("track", room, local);
      }
      seen = { ...local.intents };
    }
    const action = controls ? intentOf(room, local, seen) : null;
    if (action === "wait" || (action === "track" && local.loading)) return;
    if (action) return act(action, room, local);
    seen = { ...local.intents };
    follow(room, local, controls);
    share(room, deps.local(), controls);
    if (controls) measure(room, local);
  };

  const sync = () => {
    const room = deps.room();
    const userId = deps.userId();
    if (!room || !userId) {
      if (roomId !== null) deps.lock(false);
      roomId = null;
      mode = null;
      seen = null;
      restart();
      return;
    }
    if (room.id !== roomId) {
      roomId = room.id;
      seen = null;
      restart();
    }
    const next = deps.mode();
    if (next !== mode) {
      mode = next;
      restart();
    }
    const controls = mayControl(room, userId);
    const local = deps.local();
    if (mode === "live") {
      deps.lock(!controls);
      return live(room, local, controls, room.hostId === userId);
    }
    if (mode === "shown") {
      deps.lock(!controls);
      display(room, local);
    }
    seen = { ...local.intents };
  };

  return function tick() {
    nextCorrection = 1;
    sync();
    correctedAt = deps.now();
    correction = nextCorrection;
    deps.correctRate(correction);
  };
}

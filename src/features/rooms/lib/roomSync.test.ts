import { describe, expect, it, vi } from "vitest";
import { RealtimeError } from "@/shared/realtime/realtimeClient";
import type { RoomView } from "@/shared/realtime/protocol";
import type { Track } from "@/shared/types/track";
import {
  createRoomSync,
  QUEUE_QUIET_MS,
  trackOfRef,
  trackRefOf,
  type LocalPlayback,
} from "./roomSync";

const track: Track = {
  id: "abcdefghijk",
  title: "Song",
  artists: "Artist",
  coverUrl: "https://covers.example/1.jpg",
  durationMs: 200_000,
  playCount: 0,
};

const item = {
  itemId: "item-1",
  track: trackRefOf(track)!,
  addedBy: "host",
  addedAt: 0,
};

const roomWith = (patch: Partial<RoomView> = {}): RoomView => ({
  id: "room",
  version: 1,
  hostId: "host",
  hostOnline: true,
  createdAt: 0,
  settings: { controlMode: "host", maxMembers: 50 },
  members: [],
  invites: [],
  current: null,
  queue: [],
  playback: { itemId: null, positionMs: 0, serverTime: 0, playing: false },
  ...patch,
});

const playingRoom = (positionMs = 10_000) =>
  roomWith({
    current: item,
    playback: {
      itemId: "item-1",
      positionMs,
      serverTime: 100_000,
      playing: true,
    },
  });

const silent: LocalPlayback = {
  localSeek: 0,
  track: null,
  playing: false,
  loading: false,
  positionMs: 0,
  upcoming: [],
};

function setup(userId: string, room: RoomView, local: LocalPlayback) {
  const state = { room, local, now: 100_000 };
  const deps = {
    room: (): RoomView | null => state.room,
    userId: () => userId,
    local: () => state.local,
    localTime: (serverTime: number) => serverTime,
    now: () => state.now,
    request: vi.fn(async () => ({ itemId: "item-2", version: 2 })),
    load: vi.fn(),
    cue: vi.fn(),
    lock: vi.fn(),
    setUpcoming: vi.fn(),
    resume: vi.fn(),
    pause: vi.fn(),
    seek: vi.fn(),
    correctRate: vi.fn(),
    onError: vi.fn(),
  };
  const tick = createRoomSync(
    deps as unknown as Parameters<typeof createRoomSync>[0],
  );
  return { state, deps, tick };
}

const settle = () => new Promise((resolve) => setTimeout(resolve));

describe("room sync as the host", () => {
  const playing = { ...silent, track, playing: true, positionMs: 10_000 };

  it("puts the track it is playing into the room, once", async () => {
    const { deps, tick } = setup("host", roomWith(), playing);

    tick();
    await settle();
    tick();

    expect(deps.request.mock.calls).toEqual([
      ["room.queue.add", { track: item.track, afterItemId: null }],
      ["room.jump", { itemId: "item-2" }],
    ]);
  });

  it("keeps the host’s position when starting a room mid-track", async () => {
    const { state, deps, tick } = setup("host", roomWith(), playing);
    tick();
    await settle();
    state.room = { ...playingRoom(0), version: 2 };
    tick();
    expect(deps.request).toHaveBeenLastCalledWith("room.seek", {
      positionMs: 10_000,
    });
    expect(deps.seek).not.toHaveBeenCalled();
  });

  it("projects at the room rate without mistaking faster playback for a seek", () => {
    const room = playingRoom();
    room.playback.speedPitch = {
      playbackRate: 1.5,
      pitchSemitones: -2,
      isPitchLinked: false,
    };
    const { state, deps, tick } = setup("host", room, {
      ...playing,
      positionMs: 25_000,
    });
    state.now += 10_000;
    tick();
    expect(deps.request).not.toHaveBeenCalled();
    const listener = setup("guest", room, { ...playing });
    listener.state.now += 10_000;
    listener.tick();
    expect(listener.deps.seek).toHaveBeenCalledWith(25_000);
  });

  it("pauses the room when the host pauses", () => {
    const { deps, tick } = setup("host", playingRoom(), {
      ...playing,
      playing: false,
    });

    tick();

    expect(deps.request).toHaveBeenCalledWith("room.pause", {});
  });

  it("moves the room to the host's position after a seek", () => {
    const { deps, tick } = setup("host", playingRoom(), {
      ...playing,
      positionMs: 90_000,
    });

    tick();

    expect(deps.request).toHaveBeenCalledWith("room.seek", {
      positionMs: 90_000,
    });
  });

  it("does not restart a track that is about to end", () => {
    const { deps, tick } = setup("host", roomWith(), {
      ...playing,
      positionMs: 199_500,
    });

    tick();

    expect(deps.request).not.toHaveBeenCalled();
  });

  it("sends nothing while the room already matches", () => {
    const { deps, tick } = setup("host", playingRoom(), playing);

    tick();

    expect(deps.request).not.toHaveBeenCalled();
  });
});

describe("room sync as a listener", () => {
  it("starts the room's track, then jumps to the room's position", () => {
    const { state, deps, tick } = setup("guest", playingRoom(), silent);

    tick();
    expect(deps.load).toHaveBeenCalledWith(trackOfRef(item.track), [], true);

    state.local = { ...silent, track, playing: true };
    tick();
    expect(deps.seek).toHaveBeenCalledWith(10_000);
    expect(deps.request).not.toHaveBeenCalled();
  });

  it("pauses with the host and resumes with the host", () => {
    const local = { ...silent, track, playing: true, positionMs: 10_000 };
    const { state, deps, tick } = setup("guest", playingRoom(), local);
    tick();

    state.room = roomWith({
      current: item,
      playback: {
        itemId: "item-1",
        positionMs: 12_000,
        serverTime: 102_000,
        playing: false,
      },
    });
    tick();
    expect(deps.pause).toHaveBeenCalledTimes(1);

    state.local = { ...local, playing: false, positionMs: 12_000 };
    state.room = playingRoom(12_000);
    tick();
    expect(deps.resume).toHaveBeenCalledTimes(1);
  });

  it("leaves a listener paused when they pause on their own", () => {
    const local = { ...silent, track, playing: true, positionMs: 10_000 };
    const { state, deps, tick } = setup("guest", playingRoom(), local);
    tick();

    state.local = { ...local, playing: false };
    state.now += 5000;
    tick();

    expect(deps.resume).not.toHaveBeenCalled();
    expect(deps.load).not.toHaveBeenCalled();
  });
});

describe("room track conversion", () => {
  it("keeps local files out of rooms", () => {
    expect(trackRefOf({ ...track, id: "local:abc" })).toBeNull();
  });
});

describe("room clock correction", () => {
  const listening = { ...silent, track, playing: true, positionMs: 10_000 };

  it.each([-3000, -800, 800, 3000])(
    "converges from %i ms without a seek or a room write",
    (delta) => {
      const { state, tick, deps } = setup("listener", playingRoom(), {
        ...listening,
        positionMs: 10_000 - delta,
      });
      for (let i = 0; i < 160; i++) {
        tick();
        const factor = deps.correctRate.mock.lastCall![0];
        if (i === 0) expect(factor).toBeCloseTo(1 + Math.sign(delta) * 0.02);
        expect(Math.abs(factor - 1)).toBeLessThanOrEqual(0.06001);
        state.local.positionMs += factor * 500;
        state.now += 500;
      }
      expect(Math.abs(state.local.positionMs - 90_000)).toBeLessThanOrEqual(50);
      expect(deps.correctRate).toHaveBeenLastCalledWith(1);
      expect(deps.seek).not.toHaveBeenCalled();
      expect(deps.request).not.toHaveBeenCalled();
    },
  );

  it("ignores clock noise and tapers relative to the room rate without compounding", () => {
    const room = playingRoom();
    room.playback.speedPitch = {
      playbackRate: 1.5,
      pitchSemitones: -2,
      isPitchLinked: false,
    };
    const { state, deps, tick } = setup("listener", room, {
      ...listening,
      positionMs: 9900,
    });
    tick();
    expect(deps.correctRate).toHaveBeenLastCalledWith(1);
    state.now += 1000;
    state.local.positionMs = 11_200;
    tick();
    tick();
    expect(deps.correctRate).toHaveBeenLastCalledWith(1.02);
    state.now += 500;
    state.local.positionMs = 12_100;
    tick();
    expect(deps.correctRate).toHaveBeenLastCalledWith(1.01);
    state.now += 500;
    state.local.positionMs = 12_970;
    tick();
    expect(deps.correctRate).toHaveBeenLastCalledWith(1);
    expect(deps.seek).not.toHaveBeenCalled();
  });

  it("uses the projected server position and the existing cooldown beyond 3 s", () => {
    const { state, tick, deps } = setup("listener", playingRoom(), {
      ...listening,
      positionMs: 6999,
    });
    tick();
    state.now += 500;
    tick();
    expect(deps.seek.mock.calls).toEqual([[10_000]]);
    expect(deps.correctRate).toHaveBeenLastCalledWith(1);
  });

  it("distinguishes a continuous speed change from a short remote seek", () => {
    const { state, tick, deps } = setup("listener", playingRoom(), {
      ...listening,
    });
    tick();
    state.now += 1000;
    state.room = {
      ...state.room,
      playback: {
        ...state.room.playback,
        serverTime: state.now,
        positionMs: 11_000,
        speedPitch: {
          playbackRate: 1.5,
          pitchSemitones: 0,
          isPitchLinked: false,
        },
      },
    };
    tick();
    expect(deps.seek).not.toHaveBeenCalled();
    expect(deps.correctRate).toHaveBeenLastCalledWith(1.02);
    state.room = {
      ...state.room,
      playback: { ...state.room.playback, positionMs: 12_000 },
    };
    tick();
    expect(deps.seek).toHaveBeenCalledWith(12_000);
    expect(deps.correctRate).toHaveBeenLastCalledWith(1);
  });

  it.each(["guest", "host"])(
    "does not publish a %s's stall as a seek, but does publish a manual seek",
    (id) => {
      const room = playingRoom();
      room.members = [
        {
          userId: "guest",
          displayName: "Guest",
          avatarUrl: null,
          joinedAt: 1,
          online: true,
          control: "granted",
        },
      ];
      const { state, tick, deps } = setup(id, room, { ...listening });
      tick();
      state.now += 2700;
      tick();
      expect(deps.correctRate).toHaveBeenLastCalledWith(1.02);
      expect(deps.request).not.toHaveBeenCalled();
      expect(deps.seek).not.toHaveBeenCalled();
      state.local = { ...listening, positionMs: 12_000, localSeek: 1 };
      tick();
      expect(deps.request).toHaveBeenCalledWith("room.seek", {
        positionMs: 12_000,
      });
      expect(deps.correctRate).toHaveBeenLastCalledWith(1);
    },
  );

  it.each(["paused", "loading", "leaving", "switching", "ending"])(
    "resets correction when %s",
    (reason) => {
      const { state, tick, deps } = setup("listener", playingRoom(), {
        ...listening,
        positionMs: 9000,
      });
      tick();
      expect(deps.correctRate).toHaveBeenLastCalledWith(1.02);
      if (reason === "paused")
        state.room = {
          ...state.room,
          playback: { ...state.room.playback, playing: false },
        };
      if (reason === "loading") state.local.loading = true;
      if (reason === "leaving") deps.room = () => null;
      if (reason === "switching") state.local.track = { ...track, id: "other" };
      if (reason === "ending") state.now += 189_000;
      tick();
      expect(deps.correctRate).toHaveBeenLastCalledWith(1);
    },
  );
});

describe("room queue", () => {
  const next: Track = { ...track, id: "nextnextnex", title: "Next" };
  const nextItem = { ...item, itemId: "item-next", track: trackRefOf(next)! };
  const hosting = {
    ...silent,
    track,
    playing: true,
    positionMs: 10_000,
    upcoming: [next],
  };

  it("sends the host's upcoming tracks, and waits for the room to catch up", async () => {
    const { deps, tick } = setup("host", playingRoom(), hosting);

    tick();
    await settle();
    tick();

    expect(deps.request.mock.calls).toEqual([
      [
        "room.queue.replace",
        {
          roomId: "room",
          version: 1,
          playFirst: false,
          total: 1,
          offset: 0,
          tracks: [nextItem.track],
        },
      ],
    ]);
  });

  it("drops tracks the host no longer has coming up", () => {
    const room = { ...playingRoom(), queue: [nextItem] };
    const { deps, tick } = setup("host", room, { ...hosting, upcoming: [] });

    tick();

    expect(deps.request).toHaveBeenCalledWith("room.queue.replace", {
      roomId: "room",
      version: 1,
      playFirst: false,
      total: 0,
      offset: 0,
      tracks: [],
    });
  });

  it("starts with the whole playlist, skipping local files without losing duplicate tracks", async () => {
    const upcoming = Array.from({ length: 35 }, (_, i) => ({
      ...next,
      id: "next-" + i,
    }));
    const { deps, tick } = setup("host", roomWith(), {
      ...hosting,
      upcoming: [next, { ...next, id: "local:1" }, ...upcoming, next],
    });
    tick();
    await settle();
    expect(deps.request.mock.calls).toEqual([
      [
        "room.queue.replace",
        {
          roomId: "room",
          version: 1,
          playFirst: true,
          offset: 0,
          total: 38,
          tracks: [track, next, ...upcoming, next].map(trackRefOf),
        },
      ],
    ]);
  });

  it("falls back to add on old servers only, never on a failed upload", async () => {
    for (const code of ["unknown_type", "timeout"] as const) {
      const { deps, tick } = setup("host", playingRoom(), hosting);
      deps.request.mockRejectedValueOnce(new RealtimeError(code, "failed"));
      tick();
      await settle();
      tick();
      if (code === "unknown_type") {
        expect(deps.request).toHaveBeenLastCalledWith("room.queue.add", {
          track: nextItem.track,
          afterItemId: null,
        });
      } else {
        expect(deps.request).toHaveBeenLastCalledWith(
          "room.queue.replace",
          expect.anything(),
        );
        expect(deps.onError).toHaveBeenCalledTimes(1);
      }
    }
  });

  it("ignores an old upload acknowledgement after switching rooms", async () => {
    const { state, deps, tick } = setup("host", playingRoom(), hosting);
    let finish!: () => void;
    deps.request.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = () => resolve({ version: 99, itemId: "old" });
      }),
    );
    tick();
    state.room = { ...playingRoom(), id: "other", queue: [nextItem] };
    tick();
    finish();
    await settle();
    state.room = { ...state.room, version: 2, queue: [] };
    tick();
    expect(deps.request).toHaveBeenLastCalledWith(
      "room.queue.replace",
      expect.objectContaining({ roomId: "other" }),
    );
  });

  it("jumps to a queued track instead of adding it again", async () => {
    const room = { ...playingRoom(), queue: [nextItem] };
    const { deps, tick } = setup("host", room, {
      ...hosting,
      track: next,
      upcoming: [],
    });

    tick();
    await settle();

    expect(deps.request.mock.calls).toEqual([
      ["room.jump", { itemId: "item-next" }],
    ]);
  });

  it("shows the host's upcoming tracks to a listener", () => {
    const room = { ...playingRoom(), queue: [nextItem] };
    const { deps, tick } = setup("guest", room, {
      ...silent,
      track,
      playing: true,
      positionMs: 10_000,
    });

    tick();

    expect(deps.setUpcoming).toHaveBeenCalledWith([trackOfRef(nextItem.track)]);
  });

  it("loads the track paused for someone who joins a paused room", () => {
    const room = roomWith({
      current: item,
      queue: [nextItem],
      playback: {
        itemId: "item-1",
        positionMs: 30_000,
        serverTime: 100_000,
        playing: false,
      },
    });
    const { deps, tick } = setup("guest", room, silent);

    tick();

    expect(deps.cue).toHaveBeenCalledWith(
      trackOfRef(item.track),
      [trackOfRef(nextItem.track)],
      30_000,
      true,
    );
  });
});

describe("room control for guests", () => {
  const member = {
    userId: "guest",
    displayName: "Guest",
    avatarUrl: null,
    joinedAt: 0,
    online: true,
    control: "granted" as const,
  };
  const controlled = (patch: Partial<RoomView> = {}) => ({
    ...playingRoom(),
    members: [member],
    ...patch,
  });
  const listening = { ...silent, track, playing: true, positionMs: 10_000 };

  it("sends a granted guest's pause to the room", () => {
    const { state, deps, tick } = setup("guest", controlled(), listening);
    tick();

    state.local = { ...listening, playing: false };
    tick();

    expect(deps.request).toHaveBeenCalledWith("room.pause", {});
    expect(deps.resume).not.toHaveBeenCalled();
  });

  it("sends a seek from a guest when everyone may control", () => {
    const room = controlled({
      settings: { controlMode: "members", maxMembers: 50 },
      members: [{ ...member, control: "none" as const }] as never,
    });
    const { state, deps, tick } = setup("guest", room, listening);
    tick();

    state.local = { ...listening, positionMs: 90_000, localSeek: 1 };
    tick();

    expect(deps.request).toHaveBeenCalledWith("room.seek", {
      positionMs: 90_000,
    });
  });

  it("keeps a guest without controls from changing the room", () => {
    const room = controlled({
      members: [{ ...member, control: "forbidden" as const }] as never,
    });
    const { state, deps, tick } = setup("guest", room, listening);
    tick();

    state.local = { ...listening, playing: false };
    tick();

    expect(deps.request).not.toHaveBeenCalled();
  });

  it("makes the host follow a guest's pause instead of undoing it", () => {
    const { state, deps, tick } = setup("host", playingRoom(), listening);
    tick();

    state.room = {
      ...playingRoom(),
      version: 2,
      playback: {
        itemId: "item-1",
        positionMs: 10_000,
        serverTime: 101_000,
        playing: false,
      },
    };
    tick();

    expect(deps.pause).toHaveBeenCalledTimes(1);
    expect(deps.request).not.toHaveBeenCalled();
  });
});

describe("room queue for a member", () => {
  const itemOf = (id: string) => ({
    ...item,
    itemId: `item-${id}`,
    track: { ...item.track, id },
  });
  const [a, b, c] = ["aaaaaaaaaaa", "bbbbbbbbbbb", "ccccccccccc"].map(itemOf);
  const listening = { ...silent, track, playing: true, positionMs: 10_000 };
  const mirrored = (queue: RoomView["queue"]) =>
    queue.map((entry) => trackOfRef(entry.track));
  const roomQueue = (queue: RoomView["queue"], version: number) => ({
    ...playingRoom(),
    version,
    queue,
  });

  it("applies a complete host update immediately and restores it on a new listener", () => {
    const { state, deps, tick } = setup("guest", roomQueue([], 1), listening);
    tick();
    const full = [a!, b!, c!];
    state.room = { ...roomQueue(full, 2), queueComplete: true };
    tick();
    expect(deps.setUpcoming).toHaveBeenCalledWith(mirrored(full));
    const restarted = setup("guest", state.room, silent);
    restarted.tick();
    expect(restarted.deps.load).toHaveBeenCalledWith(
      trackOfRef(item.track),
      mirrored(full),
      true,
    );
  });

  it("applies a queue the host sends piece by piece once, whole", () => {
    const before = [a!, b!, c!];
    const { state, deps, tick } = setup("guest", roomQueue(before, 1), {
      ...listening,
      upcoming: mirrored(before),
    });
    tick();

    const steps = [[c!], [c!, a!], [c!, a!, b!]];
    for (const [index, queue] of steps.entries()) {
      state.room = roomQueue(queue, index + 2);
      state.now += 200;
      tick();
    }
    expect(deps.setUpcoming).not.toHaveBeenCalled();

    state.now += QUEUE_QUIET_MS;
    tick();

    expect(deps.setUpcoming.mock.calls).toEqual([[mirrored([c!, a!, b!])]]);
  });

  it("moves to the next track without waiting for the queue to settle", () => {
    const { state, deps, tick } = setup("guest", roomQueue([a!, b!], 1), {
      ...listening,
      upcoming: mirrored([a!, b!]),
    });
    tick();

    state.now += 100;
    state.room = {
      ...roomQueue([b!], 2),
      current: a!,
      playback: {
        itemId: a!.itemId,
        positionMs: 0,
        serverTime: state.now,
        playing: true,
      },
    };
    tick();

    expect(deps.load).toHaveBeenCalledWith(
      trackOfRef(a!.track),
      mirrored([b!]),
      true,
    );
  });

  it("locks the queue while following and releases it outside", () => {
    const { state, deps, tick } = setup("guest", playingRoom(), listening);
    tick();
    expect(deps.lock).toHaveBeenLastCalledWith(true);

    state.local = { ...listening, track: { ...track, id: "ownownownow" } };
    tick();
    expect(deps.lock).toHaveBeenLastCalledWith(false);
  });
});

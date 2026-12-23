import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RoomView, TrackRef } from "@/shared/realtime/protocol";
import { createRoomSync, type LocalPlayback, type RoomMode } from "./roomSync";

interface Song {
  id: string;
  local?: boolean;
}

const LENGTH = 200_000;
const ref = (id: string): TrackRef => ({
  id,
  title: id,
  artists: [{ name: "Artist" }],
  durationMs: LENGTH,
});
const songs = (...ids: string[]): Song[] => ids.map((id) => ({ id }));

let now = 0;
let item = 0;

class Room {
  view: RoomView = {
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
    sound: {
      reverb: false,
      level: 0,
      eq: { on: false, bands: [1], gains: [0] },
    },
  };
  refuse: string | null = null;
  log: string[] = [];

  private change(patch: Partial<RoomView>) {
    this.view = { ...this.view, ...patch, version: this.view.version + 1 };
    return { version: this.view.version };
  }

  private entry(track: TrackRef) {
    return { itemId: `i${++item}`, track, addedBy: "host", addedAt: now };
  }

  position() {
    const { playing, positionMs, serverTime } = this.view.playback;
    return playing ? positionMs + Math.max(0, now - serverTime) : positionMs;
  }

  private begin(
    current: RoomView["current"],
    queue: RoomView["queue"],
    positionMs: number,
    playing: boolean,
    lead = 0,
  ) {
    return this.change({
      current,
      queue,
      playback: {
        itemId: current?.itemId ?? null,
        positionMs,
        playing,
        serverTime: now + lead,
      },
    });
  }

  control(userId: string, control: "none" | "granted") {
    this.change({
      members: [
        ...this.view.members.filter((member) => member.userId !== userId),
        {
          userId,
          displayName: userId,
          avatarUrl: null,
          joinedAt: 0,
          online: true,
          control,
          muted: false,
        },
      ],
    });
  }

  advance() {
    const [next = null, ...rest] = this.view.queue;
    return this.begin(next, rest, 0, !!next, next ? 1500 : 0);
  }

  request = async (type: string, payload: Record<string, never>) => {
    this.log.push(type);
    if (this.refuse) throw Object.assign(new Error(), { code: this.refuse });
    const { view } = this;
    if (type === "room.play" || type === "room.pause")
      return this.begin(
        view.current,
        view.queue,
        this.position(),
        type === "room.play",
        250,
      );
    if (type === "room.seek")
      return this.begin(
        view.current,
        view.queue,
        payload.positionMs,
        view.playback.playing,
        250,
      );
    if (type === "room.skip") return this.advance();
    if (type === "room.jump") {
      const at = view.queue.findIndex(
        ({ itemId }) => itemId === payload.itemId,
      );
      return this.begin(
        view.queue[at]!,
        view.queue.slice(at + 1),
        payload.positionMs,
        true,
      );
    }
    if (type === "room.queue.replace") {
      if (payload.version !== view.version)
        throw Object.assign(new Error(), { code: "bad_request" });
      const items = (payload.tracks as TrackRef[]).map((track) =>
        this.entry(track),
      );
      if (!payload.playFirst) return this.change({ queue: items });
      return this.begin(
        items[0]!,
        items.slice(1),
        payload.positionMs,
        payload.playing,
      );
    }
    throw new Error(type);
  };
}

class Player {
  track: Song | null = null;
  upcoming: Song[] = [];
  playing = false;
  failed = false;
  locked = false;
  mode: RoomMode = "live";
  offline = false;
  seeks = 0;
  loads = 0;
  base = 0;
  at = now;
  rate = 1;
  intents = { play: 0, track: 0, seek: 0 };
  errors = vi.fn();
  alone = vi.fn();
  tick: () => void;

  constructor(
    readonly room: Room,
    readonly id: string,
    ...queue: string[]
  ) {
    [this.track = null, ...this.upcoming] = songs(...queue);
    this.tick = createRoomSync<Song>({
      room: () => room.view,
      userId: () => id,
      mode: () => this.mode,
      local: () => this.local(),
      refOf: (track) => (track.local ? null : ref(track.id)),
      trackOf: ({ id: trackId }) => ({ id: trackId }),
      localTime: (time) => time,
      now: () => now,
      request: ((type: string, payload: never) =>
        this.offline
          ? Promise.reject(Object.assign(new Error(), { code: "closed" }))
          : room.request(type, payload)) as never,
      load: (track, upcoming, positionMs) => {
        this.loads++;
        this.put(track, upcoming, positionMs, true);
      },
      show: (track, upcoming, positionMs) =>
        this.put(track, upcoming, positionMs, false),
      lock: (locked) => (this.locked = locked),
      setUpcoming: (tracks) => (this.upcoming = tracks),
      resume: () => this.set(true),
      pause: () => this.set(false),
      seek: (positionMs) => {
        this.seeks++;
        this.base = positionMs;
        this.at = now;
      },
      correctRate: (factor) => {
        this.base = this.position();
        this.at = now;
        this.rate = factor;
      },
      later: () => undefined,
      alone: this.alone,
      onError: this.errors,
    });
  }

  position() {
    return this.playing ? this.base + (now - this.at) * this.rate : this.base;
  }

  set(playing: boolean) {
    this.base = this.position();
    this.at = now;
    this.playing = playing;
  }

  put(track: Song | null, upcoming: Song[], position: number, playing = true) {
    this.track = track;
    this.upcoming = upcoming;
    this.base = position;
    this.at = now;
    this.playing = playing;
    this.failed = false;
  }

  toggle() {
    this.set(!this.playing);
    this.intents = { ...this.intents, play: this.intents.play + 1 };
  }

  choose(...ids: string[]) {
    const [first, ...rest] = songs(...ids);
    this.put(first ?? null, rest, 0, !!first);
    this.intents = { ...this.intents, track: this.intents.track + 1 };
  }

  next() {
    this.choose(...this.upcoming.map(({ id }) => id));
  }

  scrub(position: number) {
    this.base = position;
    this.at = now;
    this.intents = { ...this.intents, seek: this.intents.seek + 1 };
  }

  end() {
    const [next, ...rest] = this.upcoming;
    this.put(next ?? null, rest, 0, !!next);
  }

  ids() {
    return this.upcoming.map(({ id }) => id);
  }

  local(): LocalPlayback<Song> {
    return {
      track: this.track,
      durationMs: LENGTH,
      playing: this.playing,
      loading: false,
      failed: this.failed,
      positionMs: this.position(),
      upcoming: this.upcoming,
      intents: this.intents,
    };
  }
}

async function run(ms: number, ...players: Player[]) {
  for (let spent = 0; spent < ms; spent += 500) {
    for (const player of players) player.tick();
    await new Promise((resolve) => setImmediate(resolve));
    now += 500;
  }
}

let room: Room;
let host: Player;
let guest: Player;

beforeEach(async () => {
  now = 1_000_000;
  room = new Room();
  host = new Player(room, "host", "a", "b", "c", "d");
  host.put(host.track, host.upcoming, 40_000);
  room.control("guest", "none");
  guest = new Player(room, "guest", "mine", "also-mine");
  await run(3000, host, guest);
});

const together = () =>
  expect(Math.abs(host.position() - guest.position())).toBeLessThan(300);

describe("a room", () => {
  it("starts from where the host already is, without a restart", () => {
    expect(host.seeks).toBe(0);
    expect(guest.track?.id).toBe("a");
    expect(guest.ids()).toEqual(["b", "c", "d"]);
    expect(host.position()).toBeGreaterThan(42_000);
    together();
    expect(guest.locked).toBe(true);
    expect(host.locked).toBe(false);
  });

  it("starts paused when the host was paused", async () => {
    room = new Room();
    host = new Player(room, "host", "a", "b");
    host.put(host.track, host.upcoming, 40_000, false);
    await run(1000, host);
    expect(room.view.playback).toMatchObject({
      positionMs: 40_000,
      playing: false,
    });
  });

  it("pauses, resumes and seeks for everybody", async () => {
    host.toggle();
    await run(1000, host, guest);
    expect(guest.playing).toBe(false);
    expect(guest.position()).toBeCloseTo(host.position(), -3);
    host.toggle();
    await run(1000, host, guest);
    expect(guest.playing).toBe(true);
    host.scrub(120_000);
    await run(1500, host, guest);
    expect(guest.position()).toBeGreaterThan(120_000);
    together();
  });

  it("moves everybody to the next track with one small command", async () => {
    room.log = [];
    host.next();
    await run(1500, host, guest);
    expect(room.log).toEqual(["room.jump"]);
    expect(guest.track?.id).toBe("b");
    expect(guest.ids()).toEqual(["c", "d"]);
    together();
  });

  it("goes back and starts another list for everybody", async () => {
    host.choose("z", "a", "b");
    await run(1500, host, guest);
    expect([guest.track?.id, ...guest.ids()]).toEqual(["z", "a", "b"]);
  });

  it("stops for everybody when nothing is left", async () => {
    host.choose();
    host.track = null;
    room.view.queue = [];
    await run(1000, host, guest);
    expect(room.view.current).toBeNull();
    expect(guest.playing).toBe(false);
  });

  it("runs through a natural track change without commands", async () => {
    room.log = [];
    host.end();
    guest.end();
    room.advance();
    await run(4000, host, guest);
    expect(room.log).toEqual([]);
    expect([host.track?.id, guest.track?.id]).toEqual(["b", "b"]);
    expect(host.seeks).toBe(0);
    together();
  });

  it("does not publish the queue when a player is ahead of the room", async () => {
    room.log = [];
    host.end();
    await run(1000, host);
    expect(room.log).toEqual([]);
    room.advance();
    await run(1000, host, guest);
    expect(host.ids()).toEqual(["c", "d"]);
  });
});

describe("a member with the controls", () => {
  beforeEach(async () => {
    room.control("guest", "granted");
    await run(1000, host, guest);
  });

  it("does everything the host does, and the host follows", async () => {
    expect(guest.locked).toBe(false);
    guest.toggle();
    await run(1000, host, guest);
    expect(host.playing).toBe(false);
    guest.toggle();
    await run(1000, host, guest);
    expect(host.playing).toBe(true);
    guest.next();
    await run(1500, host, guest);
    expect(host.track?.id).toBe("b");
    guest.choose("x", "y");
    await run(1500, host, guest);
    expect([host.track?.id, ...host.ids()]).toEqual(["x", "y"]);
    together();
  });

  it("keeps additions of two people made at the same moment", async () => {
    host.upcoming = songs("b", "h", "c", "d");
    guest.upcoming = songs("b", "c", "d", "g");
    await run(4000, host, guest);
    expect(host.ids()).toEqual(["b", "h", "c", "d", "g"]);
    expect(guest.ids()).toEqual(host.ids());
  });

  it("removes and reorders for everybody", async () => {
    guest.upcoming = songs("d", "b");
    await run(2000, host, guest);
    expect(host.ids()).toEqual(["d", "b"]);
  });

  it("loses the controls at once", async () => {
    room.control("guest", "none");
    guest.toggle();
    await run(1000, host, guest);
    expect(host.playing).toBe(true);
    expect(guest.locked).toBe(true);
  });

  it("goes back to the room when the server refuses", async () => {
    room.refuse = "not_host";
    guest.choose("x");
    await run(2000, host, guest);
    room.refuse = null;
    expect(guest.track?.id).toBe("a");
    expect(host.track?.id).toBe("a");
  });
});

describe("accidents stay personal", () => {
  it("does not pause the room when one device goes silent by itself", async () => {
    host.set(false);
    await run(2000, host, guest);
    expect(host.playing).toBe(false);
    expect(guest.playing).toBe(true);
  });

  it("waits for the next track when this one does not play here", async () => {
    room.log = [];
    guest.set(false);
    guest.failed = true;
    await run(3000, host, guest);
    expect(room.log).toEqual([]);
    expect(guest.loads).toBe(1);
    host.next();
    await run(1000, host, guest);
    expect(guest.track?.id).toBe("b");
    expect(guest.playing).toBe(true);
  });

  it("carries out a pause made while the connection was gone", async () => {
    host.offline = true;
    host.toggle();
    await run(3000, host, guest);
    expect(host.playing).toBe(false);
    host.offline = false;
    await run(1500, host, guest);
    expect(guest.playing).toBe(false);
  });

  it("keeps a local file of the host out of the room", async () => {
    host.choose("file");
    host.track = { id: "file", local: true };
    await run(1500, host, guest);
    expect(guest.playing).toBe(false);
    expect(host.track.id).toBe("file");
    expect(host.playing).toBe(true);
    expect(host.alone).toHaveBeenCalledTimes(1);
  });
});

describe("where the sound is", () => {
  it("shows the room without playing until the person joins the sound", async () => {
    const second = new Player(room, "guest", "mine");
    second.mode = "shown";
    second.put(second.track, [], 0, false);
    await run(1000, host, second);
    expect(second.track?.id).toBe("a");
    expect(second.playing).toBe(false);
    second.mode = "live";
    await run(1500, host, second);
    expect(second.playing).toBe(true);
    expect(Math.abs(second.position() - host.position())).toBeLessThan(300);
  });

  it("stays out of the way on a remote", async () => {
    const remote = new Player(room, "host", "whatever");
    remote.mode = "away";
    room.log = [];
    remote.toggle();
    await run(1500, host, remote);
    expect(room.log).toEqual([]);
    expect(remote.track?.id).toBe("whatever");
  });

  it("adopts the room after the sound moves to another device of the host", async () => {
    const phone = new Player(room, "host", "a", "b", "c", "d");
    phone.put(phone.track, phone.upcoming, 30_000);
    host.mode = "away";
    room.log = [];
    await run(2000, phone, guest);
    expect(room.log).toEqual([]);
    expect(Math.abs(phone.position() - guest.position())).toBeLessThan(300);
  });

  it("plays what the person picked on a device that was not in the room yet", async () => {
    const second = new Player(room, "host", "mine");
    second.mode = "shown";
    second.put(second.track, [], 0, false);
    await run(500, second);
    second.choose("x", "y");
    second.mode = "live";
    await run(1500, second, guest);
    expect(guest.track?.id).toBe("x");
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type {
  PlaybackItem,
  PlaybackPosition,
  PlaybackSession,
} from "@/shared/realtime/protocol";
import {
  PlaybackLink,
  type LinkedPlayer,
  type LinkTransport,
  type PlayerSnapshot,
} from "./playbackLink";
import { predict } from "./predict";
import { queueParts } from "./report";

const items = (...ids: string[]): PlaybackItem[] =>
  ids.map((id, key) => ({
    key,
    track: {
      id,
      title: id,
      artists: [{ name: "Artist" }],
      durationMs: 200_000,
    },
  }));

const place = (over: Partial<PlaybackPosition> = {}): PlaybackPosition => ({
  index: 0,
  positionMs: 0,
  playing: true,
  rate: 1,
  shuffle: false,
  repeat: "off",
  endless: null,
  missing: [],
  ...over,
});

const session = (over: Partial<PlaybackSession> = {}): PlaybackSession => ({
  ...place(),
  term: 1,
  version: 1,
  queueVersion: 1,
  serverTime: Date.now(),
  output: { deviceId: "phone", instanceId: "p", online: true },
  pending: null,
  ...over,
});

type Request = { type: string; payload: Record<string, unknown> };

function setup(local: PlayerSnapshot | null = null) {
  const requests: Request[] = [];
  const events = new Map<string, (payload: never) => void>();
  const answers: Record<string, unknown> = {
    "playback.attach": { session: null, queue: [], devices: [] },
    "playback.queue": { term: 7, version: 1 },
    "playback.report": { term: 7, version: 2 },
    "playback.transfer": { term: 5 },
    "playback.claim": { term: 5, version: 9 },
  };
  let opened = () => {};
  let closed = () => {};
  const transport = {
    request: (type: string, payload: Record<string, unknown>) => {
      requests.push({ type, payload });
      const answer = answers[type] ?? {};
      return answer instanceof Error
        ? Promise.reject(answer)
        : Promise.resolve(answer);
    },
    on: (event: string, listener: (payload: never) => void) => {
      events.set(event, listener);
      return () => {};
    },
    onOpen: (listener: () => void) => ((opened = listener), () => {}),
    onClose: (listener: () => void) => ((closed = listener), () => {}),
    serverNow: () => Date.now(),
  } as unknown as LinkTransport;
  const box = { local };
  const player = {
    snapshot: vi.fn(() => box.local),
    resumes: vi.fn(() => true),
    silence: vi.fn(),
    mirror: vi.fn<LinkedPlayer["mirror"]>(),
    perform: vi.fn(),
    prime: vi.fn(),
    prepare: vi.fn<LinkedPlayer["prepare"]>(async () => "ready"),
    start: vi.fn<LinkedPlayer["start"]>(),
  };
  const link = new PlaybackLink(transport, player);
  link.start({ kind: "desktop", deviceId: "pc", instanceId: "me" });
  return {
    link,
    player,
    answers,
    box,
    emit: (event: string, payload: unknown) =>
      events.get(event)!(payload as never),
    of: (type: string) =>
      requests.filter((entry) => entry.type === type).map((r) => r.payload),
    async open() {
      opened();
      await vi.advanceTimersByTimeAsync(0);
    },
    close: () => closed(),
  };
}

const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
const local = (over: Partial<PlaybackPosition> = {}): PlayerSnapshot => ({
  items: items("x", "y"),
  state: place(over),
  volume: 0.5,
  settling: false,
});

async function remote(over: Partial<PlaybackSession> = {}) {
  const made = setup();
  made.answers["playback.attach"] = {
    session: session(over),
    queue: items("a", "b", "c"),
    devices: [],
  };
  await made.open();
  return made;
}

beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }));
afterEach(() => vi.useRealTimers());

describe("a device that opens", () => {
  it("shows what the other one plays and stays silent", async () => {
    const { link, player, of } = await remote();
    expect(link.view.role).toBe("remote");
    expect(player.mirror).toHaveBeenLastCalledWith(
      expect.objectContaining({ playing: true }),
      items("a", "b", "c"),
      0,
      true,
    );
    expect(player.start).not.toHaveBeenCalled();
    expect(of("playback.queue")).toEqual([]);
    await tick(4_000);
    expect(link.positionMs()).toBe(4_000);
  });

  it("goes silent when it played alone and another one plays", async () => {
    const made = setup(local());
    made.answers["playback.attach"] = {
      session: session(),
      queue: items("a"),
      devices: [],
    };
    await made.open();
    expect(made.player.silence).toHaveBeenCalled();
    expect(made.link.view.role).toBe("remote");
  });

  it("becomes the output when it plays and the other one is paused", async () => {
    const made = setup(local());
    made.answers["playback.attach"] = {
      session: session({ playing: false }),
      queue: items("a"),
      devices: [],
    };
    await made.open();
    expect(made.link.view.role).toBe("output");
    expect(made.of("playback.queue")).toMatchObject([{ term: null }]);
  });

  it("does nothing on an api that has no shared player", async () => {
    const made = setup(local());
    made.answers["playback.attach"] = Object.assign(new Error("no"), {
      code: "unknown_type",
    });
    await made.open();
    await tick(10_000);
    expect(made.of("playback.attach")).toHaveLength(1);
    expect(made.of("playback.queue")).toEqual([]);
    expect(made.link.view.role).toBe("off");
  });
});

describe("the volume of the other device", () => {
  const at = (volume: number) => [
    { deviceId: "phone", kind: "ios", name: null, volume, online: true },
  ];

  it("stays where it was put while older reports still arrive", async () => {
    const { link, emit } = await remote();
    const shown = () => link.view.devices[0]?.volume;
    emit("playback.devices", { devices: at(0.2) });
    for (const volume of [0.4, 0.6, 0.8]) {
      link.command({ type: "volume", volume });
      await tick(60);
    }
    for (const late of [0.4, 0.6]) {
      emit("playback.devices", { devices: at(late) });
      expect(shown()).toBe(0.8);
      await tick(200);
    }
    emit("playback.devices", { devices: at(0.8) });
    await tick(2_000);
    expect(shown()).toBe(0.8);
    emit("playback.devices", { devices: at(0.3) });
    expect(shown()).toBe(0.3);
  });

  it("goes back to the reported one when the change never lands", async () => {
    const { link, emit } = await remote();
    emit("playback.devices", { devices: at(0.2) });
    link.command({ type: "volume", volume: 0.9 });
    expect(link.view.devices[0]?.volume).toBe(0.9);
    await tick(1_500);
    expect(link.view.devices[0]?.volume).toBe(0.2);
  });
});

describe("the output", () => {
  async function output() {
    const made = setup(local());
    await made.open();
    await tick(300);
    return made;
  }

  it("reports a change once and nothing while the track just plays", async () => {
    const made = await output();
    made.box.local = local({ positionMs: 300 });
    made.link.changed();
    await tick(3_000);
    expect(made.of("playback.report")).toEqual([]);
    made.box.local = local({ positionMs: 3_300, playing: false });
    made.link.changed();
    made.link.changed();
    await tick(1_000);
    expect(made.of("playback.report")).toMatchObject([
      { term: 7, state: { playing: false } },
    ]);
  });

  it("answers a command even if nothing changed, and drops a late one", async () => {
    const made = await output();
    const command = { type: "pause" };
    made.emit("playback.perform", { term: 7, sentAt: Date.now(), command });
    await tick(300);
    expect(made.player.perform).toHaveBeenCalledTimes(1);
    expect(made.of("playback.report")).toHaveLength(1);
    made.emit("playback.perform", {
      term: 7,
      sentAt: Date.now() - 6_000,
      command,
    });
    expect(made.player.perform).toHaveBeenCalledTimes(1);
  });

  it("goes silent and follows when another device takes the sound", async () => {
    const made = await output();
    made.emit("playback.queue", { queueVersion: 2, queue: items("a") });
    made.emit("playback.changed", { session: session({ term: 8 }) });
    expect(made.player.silence).toHaveBeenCalledTimes(1);
    expect(made.link.view.role).toBe("remote");
  });

  it("says the last track stopped when the queue ran out", async () => {
    const made = await output();
    made.box.local = null;
    made.link.changed();
    await tick(500);
    expect(made.of("playback.report")).toMatchObject([
      { trackId: "x", state: { playing: false, positionMs: 200_000 } },
    ]);
  });
});

describe("a remote", () => {
  it("shows a command at once and takes it back when nobody answers", async () => {
    const { link, player } = await remote();
    link.command({ type: "pause" });
    expect(player.mirror.mock.lastCall?.[0].playing).toBe(false);
    await tick(5_000);
    expect(player.mirror.mock.lastCall?.[0].playing).toBe(true);
    expect(link.view.notice).toEqual({ deviceId: "phone", reason: "failed" });
  });

  it("ignores a state older than the one it has", async () => {
    const { link, emit } = await remote({ term: 3, version: 5 });
    emit("playback.changed", {
      session: session({ term: 3, version: 4, playing: false }),
    });
    expect(link.view.session?.playing).toBe(true);
  });

  it("gives the player back to this device when the socket stays down", async () => {
    const { link, player, close } = await remote();
    close();
    await tick(19_000);
    expect(link.view.role).toBe("remote");
    await tick(1_000);
    expect(link.view.role).toBe("free");
    expect(player.mirror.mock.lastCall?.[3]).toBe(false);
  });
});

describe("moving the sound here", () => {
  it("makes no sound before the server agreed", async () => {
    const { link, player, answers, of } = await remote();
    let agree: (value: unknown) => void = () => undefined;
    answers["playback.claim"] = new Promise((resolve) => (agree = resolve));
    void link.transfer("pc");
    expect(player.prime).toHaveBeenCalled();
    await tick(2_000);
    expect(of("playback.claim")).toEqual([{ term: 5 }]);
    expect(player.start).not.toHaveBeenCalled();
    agree({ term: 5, version: 9 });
    await tick(0);
    expect(player.start).toHaveBeenCalledTimes(1);
    expect(player.start.mock.lastCall?.[2]).toBe(2_000);
    expect(link.view.role).toBe("output");
  });

  it("stays a remote when the track is not here", async () => {
    const { link, player, of } = await remote();
    player.prepare.mockResolvedValue("unavailable");
    await link.transfer("pc");
    expect(of("playback.decline")).toEqual([
      { term: 5, reason: "unavailable" },
    ]);
    expect(player.start).not.toHaveBeenCalled();
    expect(link.view).toMatchObject({ role: "remote", notice: null });
  });
});

describe("the pieces", () => {
  it("cuts a long queue into frames the server takes", () => {
    const long = items(...Array.from({ length: 500 }, (_, i) => `t${i}`)).map(
      (item) => ({
        ...item,
        track: { ...item.track, title: "Очень длинное название ".repeat(5) },
      }),
    );
    const parts = queueParts(long, place());
    expect(parts.flatMap((part) => part.items)).toEqual(long);
    for (const payload of parts)
      expect(
        new TextEncoder().encode(
          JSON.stringify({
            v: 1,
            id: "c1000",
            type: "playback.queue",
            payload,
          }),
        ).length,
      ).toBeLessThan(16_000);
  });

  it("passes over tracks the output has not got", () => {
    const now = Date.now();
    const next = predict(
      session({ missing: [1] }),
      items("a", "b", "c"),
      { type: "next", trackId: "a" },
      now,
    );
    expect(next.session.index).toBe(2);
  });

  it("keeps the current track when the queue around it moves", () => {
    const queue = items("a", "b", "c");
    const now = Date.now();
    const at = session({ index: 1 });
    const move = { type: "move", from: 2, to: 0, trackId: "c" } as const;
    expect(predict(at, queue, move, now).session.index).toBe(2);
    const remove = { type: "remove", index: 0, trackId: "a" } as const;
    expect(predict(at, queue, remove, now).session.index).toBe(0);
  });
});

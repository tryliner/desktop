import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EventEmitter } from "node:events";
import * as dbus from "dbus-next";

vi.mock("electron", () => ({
  ipcMain: { on: vi.fn(), handle: vi.fn() },
  shell: { openExternal: vi.fn() },
}));

import { MprisManager } from "./mpris";
import type {
  MprisStatePayload,
  MprisTrackInfo,
} from "../src/features/mpris/contracts";

const MPRIS_PATH = "/org/mpris/MediaPlayer2";

interface FakeInterface {
  $name: string;
  $emitter: EventEmitter;
  [key: string]: unknown;
}

class FakeBus extends EventEmitter {
  public readonly exported = new Map<string, Map<string, FakeInterface>>();
  public readonly requestName = vi.fn(
    async (_name: string, _flags?: number) =>
      dbus.RequestNameReply.PRIMARY_OWNER,
  );
  public readonly releaseName = vi.fn(async (_name: string) => 1);
  public readonly unexport = vi.fn((path: string, iface?: FakeInterface) => {
    const interfaces = this.exported.get(path);
    if (!interfaces) return;
    if (iface) {
      interfaces.delete(iface.$name);
      if (interfaces.size === 0) this.exported.delete(path);
    } else {
      this.exported.delete(path);
    }
  });
  public readonly disconnect = vi.fn();

  public export(path: string, iface: FakeInterface): void {
    const interfaces = this.exported.get(path) ?? new Map();
    interfaces.set(iface.$name, iface);
    this.exported.set(path, interfaces);
  }
}

function dbusModuleFor(bus: FakeBus): typeof import("dbus-next") {
  return {
    sessionBus: () => bus,
    NameFlag: dbus.NameFlag,
    RequestNameReply: dbus.RequestNameReply,
    Variant: dbus.Variant,
    interface: dbus.interface,
  } as unknown as typeof import("dbus-next");
}

function fakeWindow() {
  return {
    isDestroyed: vi.fn(() => false),
    isMinimized: vi.fn(() => true),
    restore: vi.fn(),
    show: vi.fn(),
    focus: vi.fn(),
    webContents: { send: vi.fn() },
  };
}

function track(overrides: Partial<MprisTrackInfo> = {}): MprisTrackInfo {
  return {
    id: "track-1",
    title: "Song Title",
    artist: "Artist",
    album: "Album",
    coverUrl: "https://cdn.example.com/cover.jpg",
    durationMs: 200_000,
    ...overrides,
  };
}

function state(overrides: Partial<MprisStatePayload> = {}): MprisStatePayload {
  return {
    status: "playing",
    track: track(),
    positionMs: 10_000,
    durationMs: 200_000,
    volume: 1,
    playbackRate: 1,
    shuffle: false,
    repeat: "off",
    ...overrides,
  };
}

interface Signals {
  changed: Array<Record<string, dbus.Variant>>;
  seeked: number[];
}

function watchPlayer(player: FakeInterface): Signals {
  const signals: Signals = { changed: [], seeked: [] };
  player.$emitter.on(
    "properties-changed",
    (changed: Record<string, dbus.Variant>) => {
      signals.changed.push({ ...changed });
    },
  );
  player.$emitter.on("signal", (options: { name: string }, result: number) => {
    if (options.name === "Seeked") signals.seeked.push(result);
  });
  return signals;
}

function actionsFor(win: ReturnType<typeof fakeWindow>) {
  return win.webContents.send.mock.calls
    .filter(([channel]) => channel === "mpris:action")
    .map(([, action]) => action);
}

function metadataOf(player: FakeInterface) {
  return player.Metadata as Record<string, dbus.Variant>;
}

async function setup(
  options: {
    bus?: FakeBus;
    now?: () => number;
    window?: ReturnType<typeof fakeWindow> | null;
    quit?: () => void;
    processId?: number;
  } = {},
) {
  const bus = options.bus ?? new FakeBus();
  const win = options.window === undefined ? fakeWindow() : options.window;
  const logger = { warn: vi.fn() };
  const manager = new MprisManager({
    getMainWindow: () => win,
    quit: options.quit,
    processId: options.processId ?? 4242,
    now: options.now,
    logger,
    loadDbus: async () => dbusModuleFor(bus),
  });
  await manager.start();
  const exported = bus.exported.get(MPRIS_PATH);
  const root = exported?.get("org.mpris.MediaPlayer2") as
    FakeInterface | undefined;
  const player = exported?.get("org.mpris.MediaPlayer2.Player") as
    FakeInterface | undefined;
  return { manager, bus, win: win!, root, player, logger };
}

describe("MprisManager", () => {
  beforeEach(() => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("exports the service on the session bus and owns the primary name", async () => {
    const { bus, root, player, manager } = await setup();
    expect(bus.requestName).toHaveBeenCalledWith(
      "org.mpris.MediaPlayer2.liner",
      dbus.NameFlag.DO_NOT_QUEUE,
    );
    expect(bus.exported.has(MPRIS_PATH)).toBe(true);
    expect(root?.$name).toBe("org.mpris.MediaPlayer2");
    expect(player?.$name).toBe("org.mpris.MediaPlayer2.Player");
    manager.dispose();
  });

  it("connects unix bus addresses through net sockets instead of usocket", async () => {
    const previous = process.env.DBUS_SESSION_BUS_ADDRESS;
    process.env.DBUS_SESSION_BUS_ADDRESS =
      "unix:path=/run/user/1000/bus;unix:abstract=liner";
    const bus = new FakeBus();
    const sessionBus = vi.fn(() => bus);
    const module = {
      ...dbusModuleFor(bus),
      sessionBus,
    } as unknown as typeof import("dbus-next");
    const logger = { warn: vi.fn() };
    const manager = new MprisManager({
      getMainWindow: () => null,
      loadDbus: async () => module,
      logger,
    });
    try {
      await manager.start();
      expect(sessionBus).toHaveBeenCalledWith({
        busAddress: "unix:socket=/run/user/1000/bus;unix:socket=\u0000liner",
      });
      expect(bus.exported.has(MPRIS_PATH)).toBe(true);
      expect(logger.warn).not.toHaveBeenCalled();
    } finally {
      manager.dispose();
      if (previous === undefined) delete process.env.DBUS_SESSION_BUS_ADDRESS;
      else process.env.DBUS_SESSION_BUS_ADDRESS = previous;
    }
  });

  it("falls back to an instance name when the primary name is taken", async () => {
    const bus = new FakeBus();
    bus.requestName
      .mockResolvedValueOnce(dbus.RequestNameReply.EXISTS)
      .mockResolvedValueOnce(dbus.RequestNameReply.PRIMARY_OWNER);
    const { manager } = await setup({ bus, processId: 987 });
    expect(bus.requestName).toHaveBeenNthCalledWith(
      1,
      "org.mpris.MediaPlayer2.liner",
      dbus.NameFlag.DO_NOT_QUEUE,
    );
    expect(bus.requestName).toHaveBeenNthCalledWith(
      2,
      "org.mpris.MediaPlayer2.liner.instance987",
      dbus.NameFlag.DO_NOT_QUEUE,
    );
    manager.dispose();
  });

  it("stays quiet when no name can be acquired or the bus module fails to load", async () => {
    const bus = new FakeBus();
    bus.requestName.mockResolvedValue(dbus.RequestNameReply.EXISTS);
    const { manager, logger } = await setup({ bus });
    expect(bus.exported.has(MPRIS_PATH)).toBe(false);
    expect(bus.disconnect).toHaveBeenCalledTimes(1);
    expect(logger.warn).toHaveBeenCalled();
    manager.dispose();

    const failedLogger = { warn: vi.fn() };
    const failed = new MprisManager({
      getMainWindow: () => null,
      logger: failedLogger,
      loadDbus: async () => {
        throw new Error("no bus");
      },
    });
    await expect(failed.start()).resolves.toBeUndefined();
    expect(failedLogger.warn).toHaveBeenCalled();
  });

  it("exposes the minimal root interface and forwards Raise and Quit", async () => {
    const quit = vi.fn();
    const win = fakeWindow();
    const { root, manager } = await setup({ window: win, quit });

    expect(root).toBeDefined();
    expect(root!.Identity).toBe("Liner");
    expect(root!.DesktopEntry).toBe("liner");
    expect(root!.CanQuit).toBe(true);
    expect(root!.CanRaise).toBe(true);
    expect(root!.HasTrackList).toBe(false);
    expect(root!.SupportedUriSchemes).toEqual([]);
    expect(root!.SupportedMimeTypes).toEqual([]);

    (root!.Raise as () => void)();
    expect(win.restore).toHaveBeenCalled();
    expect(win.show).toHaveBeenCalled();
    expect(win.focus).toHaveBeenCalled();

    (root!.Quit as () => void)();
    expect(quit).not.toHaveBeenCalled();
    await new Promise((resolve) => setImmediate(resolve));
    expect(quit).toHaveBeenCalledTimes(1);
    manager.dispose();
  });

  it("mirrors playback status and capability flags", async () => {
    const { manager, player } = await setup();
    const signals = watchPlayer(player!);

    manager.updateState(state({ status: "playing" }));
    expect(player!.PlaybackStatus).toBe("Playing");
    expect(player!.CanGoNext).toBe(true);
    expect(player!.CanGoPrevious).toBe(true);
    expect(player!.CanPlay).toBe(true);
    expect(player!.CanPause).toBe(true);
    expect(player!.CanSeek).toBe(true);
    expect(player!.CanControl).toBe(true);
    expect(signals.changed.at(-1)).not.toHaveProperty("Position");

    manager.updateState(state({ status: "loading" }));
    expect(player!.PlaybackStatus).toBe("Playing");

    manager.updateState(state({ status: "paused" }));
    expect(player!.PlaybackStatus).toBe("Paused");

    manager.updateState(state({ status: "error", track: null }));
    expect(player!.PlaybackStatus).toBe("Stopped");
    expect(player!.CanGoNext).toBe(false);
    expect(player!.CanSeek).toBe(false);

    manager.updateState(state({ status: "idle", track: null }));
    expect(player!.PlaybackStatus).toBe("Stopped");
    manager.dispose();
  });

  it("builds sanitized track metadata and omits unusable artwork", async () => {
    const now = vi.fn(() => 1_000);
    const { manager, player } = await setup({ now });

    manager.updateState(
      state({
        track: track({
          id: "abc/123:xyz",
          coverUrl: "blob:https://example.com/cover",
        }),
        durationMs: 0,
        positionMs: 0,
      }),
    );

    const metadata = metadataOf(player!);
    expect(metadata["mpris:trackid"]?.value).toBe(
      "/org/liner/track/abc_123_xyz",
    );
    expect(metadata["xesam:title"]?.value).toBe("Song Title");
    expect(metadata["xesam:artist"]?.value).toEqual(["Artist"]);
    expect(metadata["xesam:album"]?.value).toBe("Album");
    expect(metadata["mpris:length"]?.value).toBe(200_000_000);
    expect(metadata["mpris:artUrl"]).toBeUndefined();

    manager.updateState(
      state({
        track: track({ coverUrl: "file:///tmp/cover.jpg" }),
      }),
    );
    expect(metadataOf(player!)["mpris:artUrl"]?.value).toBe(
      "file:///tmp/cover.jpg",
    );

    manager.updateState(state({ track: null }));
    expect(metadataOf(player!)["mpris:trackid"]?.value).toBe(
      "/org/mpris/MediaPlayer2/TrackList/NoTrack",
    );
    manager.dispose();
  });

  it("ignores malformed renderer payloads", async () => {
    const { manager, player } = await setup();
    const signals = watchPlayer(player!);

    const badPayloads: unknown[] = [
      null,
      "bad",
      {},
      { ...state(), status: "unknown" },
      { ...state(), positionMs: Number.NaN },
      { ...state(), durationMs: -1 },
      { ...state(), volume: Number.POSITIVE_INFINITY },
      { ...state(), track: { id: "x" } },
      { ...state(), track: { ...track(), durationMs: -4 } },
      { ...state(), playbackRate: 0 },
      { ...state(), shuffle: "yes" },
      { ...state(), repeat: "sometimes" },
    ];
    for (const payload of badPayloads) manager.updateState(payload);

    expect(signals.changed).toHaveLength(0);
    expect(signals.seeked).toHaveLength(0);
    expect(player!.PlaybackStatus).toBe("Stopped");
    expect(metadataOf(player!)["mpris:trackid"]?.value).toBe(
      "/org/mpris/MediaPlayer2/TrackList/NoTrack",
    );
    manager.dispose();
  });

  it("writes Volume through the renderer action and clamps to 0..1", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ volume: 1 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    player!.Volume = 0.5;
    expect(player!.Volume).toBe(0.5);
    expect(signals.changed.at(-1)?.Volume?.value).toBe(0.5);
    expect(actionsFor(win)).toContainEqual({
      type: "setVolume",
      volume: 0.5,
    });

    player!.Volume = 1.5;
    expect(player!.Volume).toBe(1);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "setVolume",
      volume: 1,
    });

    player!.Volume = -0.25;
    expect(player!.Volume).toBe(0);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "setVolume",
      volume: 0,
    });
    manager.dispose();
  });

  it("suppresses stale renderer volume echoes without overwriting newer MPRIS targets", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ volume: 1 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    player!.Volume = 0.2;
    player!.Volume = 0.4;
    player!.Volume = 0.6;
    expect(player!.Volume).toBe(0.6);
    expect(actionsFor(win)).toEqual([
      { type: "setVolume", volume: 0.2 },
      { type: "setVolume", volume: 0.4 },
      { type: "setVolume", volume: 0.6 },
    ]);
    const afterMpris = signals.changed.length;
    win.webContents.send.mockClear();

    // stale echo from the first scroll notches is acknowledged but not applied
    manager.updateState(state({ volume: 0.2 }));
    expect(player!.Volume).toBe(0.6);
    expect(signals.changed).toHaveLength(afterMpris);

    // final echo clears the queue without emitting a duplicate change
    manager.updateState(state({ volume: 0.6 }));
    expect(player!.Volume).toBe(0.6);
    expect(signals.changed).toHaveLength(afterMpris);

    // a real in-app change is not in the queue and updates the advertised level
    manager.updateState(state({ volume: 0.15 }));
    expect(player!.Volume).toBe(0.15);
    expect(signals.changed.at(-1)?.Volume?.value).toBe(0.15);
    expect(actionsFor(win)).toHaveLength(0);
    manager.dispose();
  });

  it("keeps long rapid volume bursts stable when echoes outpace the pending bound", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ volume: 1 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    const values: number[] = [];
    for (let i = 1; i <= 80; i++) {
      const value = i / 100;
      values.push(value);
      player!.Volume = value;
    }
    expect(player!.Volume).toBe(0.8);
    expect(actionsFor(win)).toHaveLength(80);
    const changedAfterWrites = signals.changed.length;

    for (const value of values) {
      manager.updateState(state({ volume: value }));
    }
    expect(player!.Volume).toBe(0.8);
    expect(signals.changed).toHaveLength(changedAfterWrites);
    manager.dispose();
  });

  it("coalesces duplicate MPRIS volume targets", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ volume: 1 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    player!.Volume = 0.3;
    player!.Volume = 0.3;
    expect(actionsFor(win)).toEqual([{ type: "setVolume", volume: 0.3 }]);
    expect(signals.changed).toHaveLength(1);
    manager.dispose();
  });

  it("interpolates Position while playing but advertises fixed rate 1.0", async () => {
    let now = 1_000;
    const { manager, player, win } = await setup({ now: () => now });
    manager.updateState(state({ positionMs: 5_000 }));
    win.webContents.send.mockClear();

    now = 3_000;
    expect(player!.Position).toBe(7_000_000);
    expect(player!.Rate).toBe(1);
    expect(player!.MinimumRate).toBe(1);
    expect(player!.MaximumRate).toBe(1);

    manager.updateState(
      state({ positionMs: 7_000, playbackRate: 1.5, status: "playing" }),
    );
    now = 5_000;
    expect(player!.Position).toBe(10_000_000);
    expect(player!.Rate).toBe(1);
    expect(actionsFor(win)).toEqual([]);

    player!.Rate = 2;
    expect(player!.Rate).toBe(1);
    expect(actionsFor(win)).toEqual([]);

    manager.updateState(
      state({ positionMs: 10_000, playbackRate: 1.5, status: "paused" }),
    );
    now = 9_000;
    expect(player!.Position).toBe(10_000_000);
    manager.dispose();
  });

  it("emits Seeked only for real seek drift and track changes", async () => {
    const { manager, player } = await setup();
    manager.updateState(state({ positionMs: 10_000 }));
    const signals = watchPlayer(player!);

    manager.updateState(state({ positionMs: 10_500 }));
    expect(signals.seeked).toHaveLength(0);

    manager.updateState(state({ positionMs: 12_000 }));
    expect(signals.seeked).toEqual([12_000_000]);

    manager.updateState(
      state({ track: track({ id: "track-2" }), positionMs: 0 }),
    );
    expect(signals.seeked.at(-1)).toBe(0);
    expect(metadataOf(player!)["mpris:trackid"]?.value).toBe(
      "/org/liner/track/track_2",
    );
    manager.dispose();
  });

  it("validates SetPosition track ids and clamps seeks to the track", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state({ positionMs: 10_000 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    const trackPath = "/org/liner/track/track_1";
    (player!.SetPosition as (id: string, pos: number) => void)(
      "/org/liner/track/other",
      50_000_000,
    );
    expect(signals.seeked).toHaveLength(0);
    expect(actionsFor(win)).toHaveLength(0);

    (player!.SetPosition as (id: string, pos: number) => void)(
      trackPath,
      50_000_000,
    );
    expect(signals.seeked).toEqual([50_000_000]);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "seek",
      positionMs: 50_000,
    });

    (player!.SetPosition as (id: string, pos: number) => void)(
      trackPath,
      999_000_000,
    );
    expect(signals.seeked.at(-1)).toBe(200_000_000);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "seek",
      positionMs: 200_000,
    });

    (player!.SetPosition as (id: string, pos: unknown) => void)(
      trackPath,
      "not-a-number",
    );
    expect(signals.seeked).toHaveLength(2);
    manager.dispose();
  });

  it("clamps Seek offsets and ignores zero seeks", async () => {
    const { manager, player, win } = await setup({ now: () => 5_000 });
    manager.updateState(state({ positionMs: 10_000 }));
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    (player!.Seek as (offsetUs: number) => void)(0);
    expect(signals.seeked).toHaveLength(0);

    (player!.Seek as (offsetUs: number) => void)(5_000_000);
    expect(signals.seeked.at(-1)).toBe(15_000_000);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "seek",
      positionMs: 15_000,
    });

    (player!.Seek as (offsetUs: number) => void)(-100_000_000);
    expect(signals.seeked.at(-1)).toBe(0);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "seek",
      positionMs: 0,
    });
    manager.dispose();
  });

  it("forwards transport actions to the main window", async () => {
    const { manager, player, win } = await setup();
    (player!.Next as () => void)();
    (player!.Previous as () => void)();
    (player!.Pause as () => void)();
    (player!.PlayPause as () => void)();
    (player!.Stop as () => void)();
    (player!.Play as () => void)();

    expect(actionsFor(win)).toEqual([
      { type: "next" },
      { type: "previous" },
      { type: "pause" },
      { type: "playPause" },
      { type: "stop" },
      { type: "play" },
    ]);
    manager.dispose();
  });

  it("supports shuffle and loop status control", async () => {
    const { manager, player, win } = await setup();
    manager.updateState(state());
    const signals = watchPlayer(player!);
    win.webContents.send.mockClear();

    player!.Shuffle = true;
    expect(player!.Shuffle).toBe(true);
    expect(signals.changed.at(-1)?.Shuffle?.value).toBe(true);
    expect(actionsFor(win).at(-1)).toEqual({
      type: "setShuffle",
      shuffle: true,
    });

    player!.LoopStatus = "Track";
    expect(player!.LoopStatus).toBe("Track");
    expect(signals.changed.at(-1)?.LoopStatus?.value).toBe("Track");
    expect(actionsFor(win).at(-1)).toEqual({
      type: "setRepeat",
      repeat: "one",
    });
    manager.dispose();
  });

  it("cleans up the service on dispose and is idempotent", async () => {
    const { manager, bus, player } = await setup();
    manager.updateState(state());
    const signals = watchPlayer(player!);
    const changedBefore = signals.changed.length;

    manager.dispose();
    manager.dispose();

    expect(bus.unexport).toHaveBeenCalledWith(MPRIS_PATH);
    expect(bus.releaseName).toHaveBeenCalledWith(
      "org.mpris.MediaPlayer2.liner",
    );
    expect(bus.disconnect).toHaveBeenCalledTimes(1);

    manager.updateState(state({ status: "paused", volume: 0.2 }));
    expect(signals.changed).toHaveLength(changedBefore);
  });
});

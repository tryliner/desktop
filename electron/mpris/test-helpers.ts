import { vi } from "vitest";
import type * as dbus from "dbus-next";
import type {
  MprisAction,
  MprisStatePayload,
  MprisTrackInfo,
} from "../../src/features/mpris";
import { MprisManager } from "../mpris.js";
import type { MprisDbusLoader } from "./types.js";
import { FakeBus, dbusModuleFor, type FakeInterface } from "./test-dbus.js";

const MPRIS_PATH = "/org/mpris/MediaPlayer2";

export function fakeWindow() {
  return {
    isDestroyed: vi.fn(() => false),
    isMinimized: vi.fn(() => true),
    restore: vi.fn(),
    show: vi.fn(),
    focus: vi.fn(),
    webContents: { send: vi.fn() },
  };
}

export type FakeWindow = ReturnType<typeof fakeWindow>;

export function track(overrides: Partial<MprisTrackInfo> = {}): MprisTrackInfo {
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

export function state(
  overrides: Partial<MprisStatePayload> = {},
): MprisStatePayload {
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

export interface Signals {
  changed: Array<Record<string, dbus.Variant>>;
  seeked: number[];
}

export function watchPlayer(player: FakeInterface): Signals {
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

export function actionsFor(win: FakeWindow): MprisAction[] {
  return win.webContents.send.mock.calls
    .filter(([channel]) => channel === "mpris:action")
    .map(([, action]) => action as MprisAction);
}

export function metadataOf(player: FakeInterface) {
  return player.Metadata as Record<string, dbus.Variant>;
}

export async function setup(
  options: {
    bus?: FakeBus;
    now?: () => number;
    window?: FakeWindow;
    quit?: () => void;
    processId?: number;
    loadDbus?: MprisDbusLoader;
  } = {},
) {
  const bus = options.bus ?? new FakeBus();
  const win = options.window ?? fakeWindow();
  const logger = { warn: vi.fn() };
  const manager = new MprisManager({
    getMainWindow: () => win,
    quit: options.quit,
    processId: options.processId ?? 4242,
    now: options.now,
    logger,
    loadDbus: options.loadDbus ?? (async () => dbusModuleFor(bus)),
  });
  await manager.start();
  const exported = bus.exported.get(MPRIS_PATH);
  const root = exported?.get("org.mpris.MediaPlayer2");
  const player = exported?.get("org.mpris.MediaPlayer2.Player");
  return { manager, bus, win, root, player, logger };
}

export function trackPath(id: string): string {
  return `/org/liner/track/${Buffer.from(id, "utf8").toString("hex")}`;
}

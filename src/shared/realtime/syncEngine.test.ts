import { describe, expect, it, vi } from "vitest";
import { SyncEngine, type SyncSnapshot } from "./syncEngine";

function setup(saved: SyncSnapshot | null) {
  let versions = { playlists: 3 };
  let epoch = "a";
  let open = () => {};
  let push = (_change: unknown) => {};
  let stored = saved;
  const client = {
    request: vi.fn(async () => ({ epoch, versions })),
    on: (_event: string, listener: (change: unknown) => void) => {
      push = listener;
      return () => {};
    },
    onOpen: (listener: () => void) => {
      open = listener;
      return () => {};
    },
  };
  const engine = new SyncEngine(client as never, {
    read: () => stored,
    write: (next) => (stored = next),
  });
  const handler = vi.fn();
  engine.on("playlists", handler);
  return {
    handler,
    request: client.request,
    stored: () => stored,
    open: async (next = versions.playlists, nextEpoch = epoch) => {
      versions = { playlists: next };
      epoch = nextEpoch;
      open();
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
    push: async (version: number) => {
      push({ epoch, version, topic: "playlists", op: "upsert", id: "p" });
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
  };
}

describe("SyncEngine", () => {
  it("loads everything that has changed the first time it connects", async () => {
    const world = setup(null);
    await world.open();
    expect(world.handler).toHaveBeenCalledExactlyOnceWith(null);
    expect(world.stored()).toEqual({ epoch: "a", versions: { playlists: 3 } });
  });

  it("applies the next change and reloads over a gap", async () => {
    const world = setup(null);
    await world.open();
    world.handler.mockClear();
    await world.push(4);
    expect(world.handler).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "p" }),
    );
    await world.push(9);
    expect(world.handler).toHaveBeenLastCalledWith(null);
    await world.push(9);
    expect(world.handler).toHaveBeenCalledTimes(2);
  });

  it("reloads what changed while the app was closed", async () => {
    const world = setup({ epoch: "a", versions: { playlists: 1 } });
    await world.open();
    expect(world.handler).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("reloads everything when the server lost its counters", async () => {
    const world = setup({ epoch: "a", versions: { playlists: 3 } });
    await world.open(1, "b");
    expect(world.handler).toHaveBeenCalledExactlyOnceWith(null);
  });

  it("tries again when a reload failed", async () => {
    const world = setup({ epoch: "a", versions: { playlists: 1 } });
    world.handler.mockRejectedValueOnce(new Error("offline"));
    await world.open();
    expect(world.stored()?.versions.playlists).toBe(1);
    await world.open();
    expect(world.stored()?.versions.playlists).toBe(3);
  });

  it("tries again by itself while the socket stays open", async () => {
    vi.useFakeTimers();
    try {
      const world = setup({ epoch: "a", versions: { playlists: 1 } });
      world.handler.mockRejectedValueOnce(new Error("offline"));
      const opened = world.open();
      await vi.advanceTimersByTimeAsync(0);
      await opened;
      expect(world.stored()?.versions.playlists).toBe(1);
      await vi.advanceTimersByTimeAsync(3_000);
      expect(world.stored()?.versions.playlists).toBe(3);
      await vi.advanceTimersByTimeAsync(600_000);
      expect(world.handler).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("asks for the versions again when the first request failed", async () => {
    vi.useFakeTimers();
    try {
      const world = setup({ epoch: "a", versions: { playlists: 1 } });
      world.request.mockRejectedValueOnce(new Error("timeout"));
      const opened = world.open();
      await vi.advanceTimersByTimeAsync(0);
      await opened;
      expect(world.handler).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(3_000);
      expect(world.handler).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });
});

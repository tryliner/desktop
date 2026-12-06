import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  setActivity: vi.fn(async (_activity: Record<string, unknown>) => undefined),
  clearActivity: vi.fn(async () => undefined),
  clients: [] as string[],
}));

vi.mock("electron", () => ({ ipcMain: { on: vi.fn(), handle: vi.fn() } }));

vi.mock("@xhayper/discord-rpc", () => {
  class Client {
    user = {
      setActivity: mocks.setActivity,
      clearActivity: mocks.clearActivity,
      username: "tester",
    };
    private handlers = new Map<string, () => void>();
    constructor({ clientId }: { clientId: string }) {
      mocks.clients.push(clientId);
    }
    on(event: string, handler: () => void) {
      this.handlers.set(event, handler);
    }
    async login() {
      this.handlers.get("ready")?.();
    }
    destroy() {}
  }
  return { Client, StatusDisplayType: { NAME: 0, STATE: 1, DETAILS: 2 } };
});

import {
  DiscordRpcManager,
  toDiscordImageUrl,
  toProfileUrl,
  type DiscordRpcStatePayload,
} from "./discord";

function playing(
  id: string,
  coverUrl = "https://i.ytimg.com/vi/x/hq.jpg",
): DiscordRpcStatePayload {
  return {
    status: "playing",
    track: {
      id,
      title: `Song ${id}`,
      artist: "Artist",
      coverUrl,
      durationMs: 200_000,
    },
    positionMs: 0,
    durationMs: 200_000,
    artistImageUrl: "https://lh3.googleusercontent.com/a.jpg",
  };
}

describe("toDiscordImageUrl", () => {
  it("passes only https urls short enough for discord", () => {
    expect(toDiscordImageUrl("https://i.ytimg.com/vi/x/hq.jpg")).toBe(
      "https://i.ytimg.com/vi/x/hq.jpg",
    );
    expect(toDiscordImageUrl("http://example.com/a.jpg")).toBeUndefined();
    expect(toDiscordImageUrl("blob:file:///abc")).toBeUndefined();
    expect(toDiscordImageUrl("data:image/png;base64,AAAA")).toBeUndefined();
    expect(
      toDiscordImageUrl(`https://example.com/${"a".repeat(260)}`),
    ).toBeUndefined();
    expect(toDiscordImageUrl(undefined)).toBeUndefined();
  });
});

describe("toProfileUrl", () => {
  it("builds a share link only for a valid username", () => {
    expect(toProfileUrl("vlad_01")).toMatch(/\/u\/vlad_01$/);
    expect(toProfileUrl("Vlad")).toBeUndefined();
    expect(toProfileUrl("a b")).toBeUndefined();
    expect(toProfileUrl("../x")).toBeUndefined();
    expect(toProfileUrl(undefined)).toBeUndefined();
  });
});

describe("DiscordRpcManager", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.setActivity.mockClear();
    mocks.clients.length = 0;
    process.env.LINER_DISCORD_CLIENT_ID = "123456789012345678";
  });

  afterEach(() => {
    delete process.env.LINER_DISCORD_CLIENT_ID;
    vi.useRealTimers();
  });

  it("connects with Liner's built-in application id by default", async () => {
    delete process.env.LINER_DISCORD_CLIENT_ID;
    const manager = new DiscordRpcManager();
    await vi.advanceTimersByTimeAsync(1_000);
    expect(mocks.clients).toEqual(["1561339119617974362"]);
    manager.destroy();
  });

  it("ignores an application id sent in a settings patch", async () => {
    delete process.env.LINER_DISCORD_CLIENT_ID;
    const manager = new DiscordRpcManager();
    const legacyPatch: Record<string, unknown> = {
      applicationId: "987654321098765432",
    };
    manager.updateSettings(legacyPatch);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(mocks.clients).toEqual(["1561339119617974362"]);
    manager.destroy();
  });

  it("collapses a burst of track changes into one update with the latest track", async () => {
    const manager = new DiscordRpcManager();
    await vi.advanceTimersByTimeAsync(5_000);
    mocks.setActivity.mockClear();
    for (const id of ["a", "b", "c", "d"]) {
      manager.updateState(playing(id));
      await vi.advanceTimersByTimeAsync(300);
    }
    await vi.advanceTimersByTimeAsync(5_000);
    expect(mocks.setActivity).toHaveBeenCalledTimes(1);
    expect(mocks.setActivity.mock.calls[0][0]).toMatchObject({
      details: "Song d",
    });
    manager.destroy();
  });

  it("keeps updates at least 4 seconds apart", async () => {
    const manager = new DiscordRpcManager();
    await vi.advanceTimersByTimeAsync(5_000);
    mocks.setActivity.mockClear();
    manager.updateState(playing("a"));
    await vi.advanceTimersByTimeAsync(1_100);
    manager.updateState(playing("b"));
    await vi.advanceTimersByTimeAsync(1_100);
    expect(mocks.setActivity).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(mocks.setActivity).toHaveBeenCalledTimes(2);
    manager.destroy();
  });

  it("leaves out images discord cannot load", async () => {
    const manager = new DiscordRpcManager();
    await vi.advanceTimersByTimeAsync(5_000);
    mocks.setActivity.mockClear();
    manager.updateState(playing("a", "blob:file:///cover"));
    await vi.advanceTimersByTimeAsync(5_000);
    const activity = mocks.setActivity.mock.calls[0][0];
    expect(activity.largeImageKey).toBe(
      "https://lh3.googleusercontent.com/a.jpg",
    );
    expect(activity.smallImageKey).toBeUndefined();
    manager.destroy();
  });

  it("links the profile in the text and the second button when enabled", async () => {
    const manager = new DiscordRpcManager();
    await vi.advanceTimersByTimeAsync(5_000);
    mocks.setActivity.mockClear();
    manager.updateSettings({ showProfileLink: true });
    manager.updateState({ ...playing("a"), profileUsername: "vlad_01" });
    await vi.advanceTimersByTimeAsync(5_000);
    const activity = mocks.setActivity.mock.calls[0][0] as {
      detailsUrl: string;
      buttons: { label: string; url: string }[];
    };
    expect(activity.detailsUrl).toMatch(/\/t\/a$/);
    expect(activity.buttons[1].url).toMatch(/\/u\/vlad_01$/);
    expect(activity.buttons).toHaveLength(2);
    expect(activity.buttons[0].label).toBe("Listen on Liner");
    expect(activity.buttons[1].label).toBe("My Liner profile");
    manager.destroy();
  });

  it("leaves the profile out by default and without a username", async () => {
    const manager = new DiscordRpcManager();
    await vi.advanceTimersByTimeAsync(5_000);
    mocks.setActivity.mockClear();
    manager.updateState({ ...playing("a"), profileUsername: "vlad_01" });
    await vi.advanceTimersByTimeAsync(5_000);
    const first = mocks.setActivity.mock.calls[0][0] as {
      buttons: { label: string }[];
    };
    expect(first.buttons.map((b) => b.label)).not.toContain("My Liner profile");
    manager.updateSettings({ showProfileLink: true });
    manager.updateState(playing("b"));
    await vi.advanceTimersByTimeAsync(5_000);
    const activity = mocks.setActivity.mock.calls.at(-1)![0] as {
      buttons: { label: string }[];
    };
    expect(activity.buttons.map((b) => b.label)).not.toContain(
      "My Liner profile",
    );
    manager.destroy();
  });

  it("puts the artist photo in the large slot when the cover is off", async () => {
    const manager = new DiscordRpcManager();
    await vi.advanceTimersByTimeAsync(5_000);
    mocks.setActivity.mockClear();
    manager.updateSettings({ showArtwork: false, showArtistSmallImage: true });
    manager.updateState(playing("a"));
    await vi.advanceTimersByTimeAsync(5_000);
    const activity = mocks.setActivity.mock.calls[0][0];
    expect(activity.largeImageKey).toBe(
      "https://lh3.googleusercontent.com/a.jpg",
    );
    expect(activity.smallImageKey).toBeUndefined();
    manager.destroy();
  });

  it("keeps an idle status with the profile when nothing plays unless it is turned off", async () => {
    const manager = new DiscordRpcManager();
    await vi.advanceTimersByTimeAsync(5_000);
    mocks.setActivity.mockClear();
    const idle = {
      status: "idle" as const,
      track: null,
      positionMs: 0,
      durationMs: 0,
      profileUsername: "vlad_01",
    };
    manager.updateSettings({ showIdle: false });
    manager.updateState(idle);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(mocks.setActivity).not.toHaveBeenCalled();
    manager.updateSettings({ showIdle: true, showProfileLink: true });
    await vi.advanceTimersByTimeAsync(5_000);
    const activity = mocks.setActivity.mock.calls.at(-1)![0] as {
      details: string;
      buttons: { label: string }[];
    };
    expect(activity.details).toBe("Not listening right now");
    expect(activity.buttons[0].label).toBe("My Liner profile");
    mocks.setActivity.mockClear();
    manager.updateState({ ...idle, profileUsername: undefined });
    await vi.advanceTimersByTimeAsync(5_000);
    expect(mocks.setActivity).not.toHaveBeenCalled();
    manager.destroy();
  });
});

import { describe, expect, it, vi } from "vitest";
import {
  RealtimeError,
  type RealtimeClient,
} from "@/shared/realtime/realtimeClient";
import type { RoomView } from "@/shared/realtime/protocol";
import { createRoomsStore } from "./roomsStore";

const member = (userId: string, control: "none" | "granted" = "none") => ({
  userId,
  displayName: userId,
  avatarUrl: null,
  joinedAt: 1,
  online: true,
  control,
  muted: false,
});

const roomAt = (
  version: number,
  overrides: Partial<RoomView> = {},
): RoomView => ({
  id: "r1",
  version,
  hostId: "host",
  hostOnline: true,
  createdAt: 1,
  settings: { controlMode: "host", maxMembers: 50 },
  members: [member("host"), member("alice")],
  invites: [],
  current: null,
  queue: [],
  sound: { reverb: false, level: 0, eq: { on: false, bands: [1], gains: [0] } },
  playback: { itemId: null, positionMs: 0, serverTime: 1, playing: false },
  ...overrides,
});

function fakeClient(
  request: (type: string, payload: unknown) => Promise<unknown>,
) {
  const events = new Map<string, (payload: never) => void>();
  const opens: ((hello?: { room: RoomView | null }) => void)[] = [];
  const client = {
    state: "open",
    request: vi.fn(request),
    localTime: (serverTime: number) => serverTime,
    on: (event: string, listener: (payload: never) => void) => {
      events.set(event, listener);
      return () => events.delete(event);
    },
    onOpen: (listener: (hello?: { room: RoomView | null }) => void) => {
      opens.push(listener);
      return () => undefined;
    },
  };
  return {
    client: client as unknown as RealtimeClient,
    request: client.request,
    emit: (event: string, payload: unknown) =>
      events.get(event)?.(payload as never),
    reopen: (hello?: { room: RoomView | null }) =>
      opens.forEach((listener) => listener(hello)),
  };
}

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("rooms store", () => {
  it("uses the hello queue on startup and reconnect without a second snapshot", () => {
    const fake = fakeClient(async () => ({}));
    const store = createRoomsStore(fake.client);
    const queue = Array.from({ length: 36 }, (_, i) => ({
      itemId: String(i),
      addedBy: "host",
      addedAt: 1,
      track: {
        id: "id" + i,
        title: "Song",
        artists: [{ name: "Artist" }],
        durationMs: null,
      },
    }));
    fake.reopen({ room: roomAt(4, { queue }) });
    expect(store.getState().room?.queue).toEqual(queue);
    fake.reopen({ room: roomAt(7, { queue: queue.slice(3) }) });
    expect(store.getState().room?.queue).toEqual(queue.slice(3));
    fake.reopen({ room: null });
    expect(store.getState().room).toBeNull();
    expect(fake.request).not.toHaveBeenCalledWith("room.snapshot", {});
  });

  it("restores the room of the user when the socket opens", async () => {
    const fake = fakeClient(async () => ({ room: roomAt(4) }));
    const store = createRoomsStore(fake.client);
    fake.reopen();
    await flush();
    expect(store.getState().room?.version).toBe(4);
    expect(fake.request).toHaveBeenCalledWith("room.snapshot", {});
  });

  it("clears the room when the server says the user is in none", async () => {
    const fake = fakeClient(async () => {
      throw new RealtimeError("not_in_room", "");
    });
    const store = createRoomsStore(fake.client);
    store.setState({ room: roomAt(2) });
    fake.reopen();
    await flush();
    expect(store.getState().room).toBeNull();
  });

  it("applies the next version, ignores an old one and keeps equal ones", async () => {
    const fake = fakeClient(async () => ({ room: roomAt(9) }));
    const store = createRoomsStore(fake.client);
    store.setState({ room: roomAt(5) });

    fake.emit("room.settings", {
      roomId: "r1",
      version: 6,
      settings: { controlMode: "members", maxMembers: 50 },
    });
    expect(store.getState().room?.version).toBe(6);
    expect(store.getState().room?.settings.controlMode).toBe("members");

    fake.emit("room.queue", { roomId: "r1", version: 6, queue: [] });
    expect(store.getState().room?.version).toBe(6);

    fake.emit("room.settings", {
      roomId: "r1",
      version: 3,
      settings: { controlMode: "host", maxMembers: 50 },
    });
    expect(store.getState().room?.settings.controlMode).toBe("members");
    expect(fake.request).not.toHaveBeenCalled();
  });

  it("takes a snapshot when a version was skipped", async () => {
    const fake = fakeClient(async () => ({ room: roomAt(9) }));
    const store = createRoomsStore(fake.client);
    store.setState({ room: roomAt(5) });
    fake.emit("room.queue", { roomId: "r1", version: 8, queue: [] });
    await flush();
    expect(fake.request).toHaveBeenCalledWith("room.snapshot", {});
    expect(store.getState().room?.version).toBe(9);
  });

  it("shows a control change of one member from the members event", () => {
    const fake = fakeClient(async () => ({}));
    const store = createRoomsStore(fake.client);
    store.setState({ room: roomAt(5) });
    fake.emit("room.members", {
      roomId: "r1",
      version: 6,
      hostId: "host",
      hostOnline: true,
      members: [member("host"), member("alice", "granted")],
      invites: [],
    });
    const controls = store.getState().room?.members.map((m) => m.control);
    expect(controls).toEqual(["none", "granted"]);
  });

  it("lists invited friends from the members event and drops them when they expire", () => {
    vi.useFakeTimers();
    try {
      const fake = fakeClient(async () => ({}));
      const store = createRoomsStore(fake.client);
      store.setState({ room: roomAt(5) });
      fake.emit("room.members", {
        roomId: "r1",
        version: 6,
        hostId: "host",
        hostOnline: true,
        members: [member("host")],
        invites: [
          {
            userId: "bob",
            displayName: "bob",
            avatarUrl: null,
            expiresAt: Date.now() + 1000,
          },
        ],
      });
      expect(store.getState().room?.invites.map((i) => i.userId)).toEqual([
        "bob",
      ]);
      vi.advanceTimersByTime(1200);
      expect(store.getState().room?.invites).toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("takes a room from a server that does not list invites", async () => {
    const { invites: _invites, ...older } = roomAt(1);
    const fake = fakeClient(async () => ({ room: older }));
    const store = createRoomsStore(fake.client);
    await store.getState().create();
    expect(store.getState().room?.invites).toEqual([]);
    fake.emit("room.members", {
      roomId: "r1",
      version: 2,
      hostId: "host",
      hostOnline: true,
      members: [member("host")],
    });
    expect(store.getState().room?.version).toBe(2);
    expect(store.getState().room?.invites).toEqual([]);
  });

  it("opens the room you are already in instead of failing to host", async () => {
    const fake = fakeClient(async (type) => {
      if (type === "room.create")
        throw new RealtimeError("already_in_room", "in a room");
      return { room: roomAt(3) };
    });
    const store = createRoomsStore(fake.client);
    await store.getState().create();
    expect(store.getState().room?.version).toBe(3);
  });

  it("ignores events of another room", () => {
    const fake = fakeClient(async () => ({}));
    const store = createRoomsStore(fake.client);
    store.setState({ room: roomAt(5) });
    fake.emit("room.queue", { roomId: "other", version: 6, queue: [] });
    expect(store.getState().room?.version).toBe(5);
  });

  it("remembers why the room closed", () => {
    const fake = fakeClient(async () => ({}));
    const store = createRoomsStore(fake.client);
    store.setState({ room: roomAt(5) });
    fake.emit("room.ended", { roomId: "r1", reason: "removed" });
    expect(store.getState().room).toBeNull();
    expect(store.getState().ended).toEqual({ roomId: "r1", reason: "removed" });
    store.getState().dismissEnded();
    expect(store.getState().ended).toBeNull();
  });

  it("does not report the room the user ended themselves", async () => {
    const fake = fakeClient(async () => ({}));
    const store = createRoomsStore(fake.client);
    store.setState({ room: roomAt(5) });
    await store.getState().end();
    fake.emit("room.ended", { roomId: "r1", reason: "host_left" });
    expect(store.getState().ended).toBeNull();
  });

  it("keeps an invite until it is answered and joins on accept", async () => {
    const fake = fakeClient(async (type) =>
      type === "room.invite.accept" ? { room: roomAt(2) } : {},
    );
    const store = createRoomsStore(fake.client);
    fake.emit("room.invited", {
      roomId: "r1",
      host: { userId: "host", displayName: "Host", avatarUrl: null },
      expiresAt: Date.now() + 60_000,
    });
    expect(store.getState().invites.map((invite) => invite.roomId)).toEqual([
      "r1",
    ]);
    await store.getState().acceptInvite("r1");
    expect(store.getState().room?.id).toBe("r1");
    expect(store.getState().invites).toEqual([]);
    store.getState().reset();
  });

  it("drops an invite the server no longer knows", async () => {
    const fake = fakeClient(async () => {
      throw new RealtimeError("not_found", "");
    });
    const store = createRoomsStore(fake.client);
    fake.emit("room.invited", {
      roomId: "r1",
      host: { userId: "host", displayName: "Host", avatarUrl: null },
      expiresAt: Date.now() + 60_000,
    });
    await expect(store.getState().acceptInvite("r1")).rejects.toBeInstanceOf(
      RealtimeError,
    );
    expect(store.getState().invites).toEqual([]);
    store.getState().reset();
  });

  it("sends the control of one member to the server", async () => {
    const fake = fakeClient(async () => ({ version: 7 }));
    const store = createRoomsStore(fake.client);
    await store.getState().setMemberControl("alice", "granted");
    expect(fake.request).toHaveBeenCalledWith("room.member.control", {
      userId: "alice",
      control: "granted",
    });
    await store.getState().kick("alice");
    expect(fake.request).toHaveBeenCalledWith("room.kick", { userId: "alice" });
  });
});

describe("rooms store invites", () => {
  const waiting = (roomId: string) => ({
    roomId,
    host: { userId: "host", displayName: "Host", avatarUrl: null },
    expiresAt: Date.now() + 60_000,
  });
  const roomsOf = (store: ReturnType<typeof createRoomsStore>) =>
    store.getState().invites.map((invite) => invite.roomId);
  const answering = (invites: () => unknown[]) =>
    fakeClient(async (type) => {
      if (type === "room.invite.list") return { invites: invites() };
      throw new RealtimeError("not_in_room", "");
    });

  it("shows an invite that was sent while the app was closed", async () => {
    const fake = answering(() => [waiting("r9")]);
    const store = createRoomsStore(fake.client);

    fake.reopen();
    await flush();

    expect(roomsOf(store)).toEqual(["r9"]);
    store.getState().reset();
  });

  it("drops an invite the host took back", async () => {
    const fake = answering(() => []);
    const store = createRoomsStore(fake.client);
    fake.emit("room.invited", waiting("r9"));
    fake.emit("room.invited", waiting("r8"));

    fake.emit("room.invite.revoked", { roomId: "r9" });
    expect(roomsOf(store)).toEqual(["r8"]);

    fake.reopen();
    await flush();
    expect(roomsOf(store)).toEqual([]);
  });

  it.each([
    ["ended", { roomId: "r9", reason: "host_left" }],
    ["cancelled", null],
  ])("tells the friend about an invite revoked as %s", (reason, told) => {
    const fake = answering(() => []);
    const store = createRoomsStore(fake.client);
    fake.emit("room.invited", waiting("r9"));

    fake.emit("room.invite.revoked", { roomId: "r9", reason });

    expect(store.getState().ended).toEqual(told);
    expect(roomsOf(store)).toEqual([]);
  });

  it("keeps what it has when the server cannot list invites", async () => {
    const fake = fakeClient(async () => {
      throw new RealtimeError("unknown_type", "");
    });
    const store = createRoomsStore(fake.client);
    fake.emit("room.invited", waiting("r9"));

    fake.reopen();
    await flush();

    expect(roomsOf(store)).toEqual(["r9"]);
    store.getState().reset();
  });

  it("asks the server to take an invite back", async () => {
    const fake = fakeClient(async () => ({}));
    const store = createRoomsStore(fake.client);

    await store.getState().cancelInvite("alice");

    expect(fake.request).toHaveBeenCalledWith("room.invite.cancel", {
      userId: "alice",
    });
  });
});

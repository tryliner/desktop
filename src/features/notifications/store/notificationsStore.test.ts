import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Notification } from "@/shared/contracts";

const api = vi.hoisted(() => ({
  listNotifications: vi.fn(),
  markNotificationsRead: vi.fn(),
  dismissNotification: vi.fn(),
}));
vi.mock("@/shared/api", () => ({ api }));

import { useNotificationsStore } from "./notificationsStore";

function note(id: string, readAt: string | null = null): Notification {
  return {
    id,
    kind: "friend_request",
    actor: { id: `u-${id}`, username: id, displayName: id, avatarUrl: null },
    readAt,
    createdAt: "2026-11-26T10:00:00.000Z",
  };
}

describe("notifications store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useNotificationsStore.getState().reset();
  });

  it("loads the newest page and keeps the server's unread count", async () => {
    api.listNotifications.mockResolvedValue({
      items: [note("a"), note("b", "2026-11-26T11:00:00.000Z")],
      nextCursor: null,
      unreadCount: 1,
    });
    const items = await useNotificationsStore.getState().load();
    expect(items).toHaveLength(2);
    expect(useNotificationsStore.getState()).toMatchObject({
      unreadCount: 1,
      status: "ready",
    });
  });

  it("answers nothing and says failed when the server is not reachable", async () => {
    api.listNotifications.mockRejectedValue(new Error("offline"));
    expect(await useNotificationsStore.getState().load()).toEqual([]);
    expect(useNotificationsStore.getState().status).toBe("failed");
  });

  it("puts a pushed notification on top with the count the server sent", () => {
    useNotificationsStore.setState({ items: [note("a")], unreadCount: 1 });
    useNotificationsStore.getState().receive(note("b"), 2);
    const state = useNotificationsStore.getState();
    expect(state.items.map((i) => i.id)).toEqual(["b", "a"]);
    expect(state.unreadCount).toBe(2);
  });

  it("does not list the same notification twice", () => {
    useNotificationsStore.getState().receive(note("a"), 1);
    useNotificationsStore.getState().receive(note("a"), 1);
    expect(useNotificationsStore.getState().items).toHaveLength(1);
  });

  it("marks everything read at once and tells the server", async () => {
    api.markNotificationsRead.mockResolvedValue(undefined);
    useNotificationsStore.setState({
      items: [note("a"), note("b")],
      unreadCount: 2,
    });
    await useNotificationsStore.getState().markAllRead();
    const state = useNotificationsStore.getState();
    expect(state.unreadCount).toBe(0);
    expect(state.items.every((i) => i.readAt !== null)).toBe(true);
    expect(api.markNotificationsRead).toHaveBeenCalledTimes(1);
  });

  it("dismisses one, and puts it back when the server refuses", async () => {
    useNotificationsStore.setState({
      items: [note("a"), note("b")],
      unreadCount: 2,
    });
    api.dismissNotification.mockResolvedValueOnce(undefined);
    await useNotificationsStore.getState().dismiss("a");
    expect(useNotificationsStore.getState()).toMatchObject({ unreadCount: 1 });
    expect(useNotificationsStore.getState().items.map((i) => i.id)).toEqual([
      "b",
    ]);

    api.dismissNotification.mockRejectedValueOnce(new Error("offline"));
    await useNotificationsStore.getState().dismiss("b");
    expect(useNotificationsStore.getState().items.map((i) => i.id)).toEqual([
      "b",
    ]);
    expect(useNotificationsStore.getState().unreadCount).toBe(1);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Notification } from "@/shared/contracts";

const api = vi.hoisted(() => ({
  listNotifications: vi.fn(),
  markNotificationRead: vi.fn(),
  markNotificationsRead: vi.fn(),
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

function page(items: Notification[], unreadCount: number) {
  return { items, nextCursor: null, unreadCount };
}

const ids = () => useNotificationsStore.getState().items.map((i) => i.id);

describe("notifications store", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.markNotificationRead.mockResolvedValue(undefined);
    api.markNotificationsRead.mockResolvedValue(undefined);
    useNotificationsStore.getState().reset();
  });

  it("keeps the unread ones of the newest page as toasts", async () => {
    api.listNotifications.mockResolvedValue(
      page([note("a"), note("b", "2026-11-26T11:00:00.000Z"), note("c")], 5),
    );
    await useNotificationsStore.getState().load();
    expect(ids()).toEqual(["a", "c"]);
    expect(useNotificationsStore.getState().unreadCount).toBe(5);
  });

  it("keeps what is on screen when the server is not reachable", async () => {
    useNotificationsStore.setState({ items: [note("a")], unreadCount: 1 });
    api.listNotifications.mockRejectedValue(new Error("offline"));
    await useNotificationsStore.getState().load();
    expect(ids()).toEqual(["a"]);
  });

  it("puts a pushed notification on top, once", () => {
    useNotificationsStore.setState({ items: [note("a")], unreadCount: 1 });
    useNotificationsStore.getState().receive(note("b"), 2);
    useNotificationsStore.getState().receive(note("b"), 2);
    expect(ids()).toEqual(["b", "a"]);
    expect(useNotificationsStore.getState().unreadCount).toBe(2);
  });

  it("reads one on the server when its toast closes", async () => {
    useNotificationsStore.setState({
      items: [note("a"), note("b")],
      unreadCount: 2,
    });
    await useNotificationsStore.getState().close("a");
    expect(ids()).toEqual(["b"]);
    expect(useNotificationsStore.getState().unreadCount).toBe(1);
    expect(api.markNotificationRead).toHaveBeenCalledWith("a");
  });

  it("does not bring a closed one back, even when the server has not read it yet", async () => {
    useNotificationsStore.setState({
      items: [note("a"), note("b")],
      unreadCount: 2,
    });
    api.markNotificationRead.mockRejectedValueOnce(new Error("offline"));
    await useNotificationsStore.getState().close("a");
    api.listNotifications.mockResolvedValue(page([note("a"), note("b")], 2));
    await useNotificationsStore.getState().load();
    useNotificationsStore.getState().receive(note("a"), 2);
    expect(ids()).toEqual(["b"]);
    expect(useNotificationsStore.getState().unreadCount).toBe(1);
  });

  it("brings the next page when the last toast closes and more are unread", async () => {
    useNotificationsStore.setState({ items: [note("a")], unreadCount: 3 });
    api.listNotifications.mockResolvedValue(page([note("b"), note("c")], 2));
    await useNotificationsStore.getState().close("a");
    await vi.waitFor(() => expect(ids()).toEqual(["b", "c"]));
  });

  it("closes all at once and reads them all on the server", async () => {
    useNotificationsStore.setState({
      items: [note("a"), note("b")],
      unreadCount: 40,
    });
    await useNotificationsStore.getState().closeAll();
    expect(ids()).toEqual([]);
    expect(useNotificationsStore.getState().unreadCount).toBe(0);
    expect(api.markNotificationsRead).toHaveBeenCalledTimes(1);
  });

  it("closes only notifications belonging to the given actor", async () => {
    useNotificationsStore.setState({
      items: [
        note("a"),
        { ...note("b"), actor: { ...note("b").actor, id: "other" } },
      ],
      unreadCount: 2,
    });
    await useNotificationsStore.getState().closeForActor("u-a");
    expect(ids()).toEqual(["b"]);
    expect(useNotificationsStore.getState().unreadCount).toBe(1);
    expect(api.markNotificationRead).toHaveBeenCalledWith("a");
  });
});

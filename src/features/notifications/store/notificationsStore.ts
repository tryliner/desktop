import { create } from "zustand";
import { api } from "@/shared/api";
import type { Notification } from "@/shared/contracts";

const PAGE = 30;

/**
 * The notifications still to show. Every unread notification is a toast that stays until it is
 * closed, and closing one reads it on the server, so the next start (on any desktop) shows only
 * what came after.
 */
export interface NotificationsState {
  /** unread, newest first */
  items: Notification[];
  /** unread in all pages, as the server counts them (more than `items` when they overflow a page) */
  unreadCount: number;
  /** reads the newest page; what came while the app was closed */
  load: () => Promise<void>;
  /** one arrived over the socket */
  receive: (notification: Notification, unreadCount: number) => void;
  /** the toast was closed or answered: it is read */
  close: (id: string) => Promise<void>;
  closeForActor: (actorId: string) => Promise<void>;
  closeAll: () => Promise<void>;
  reset: () => void;
}

const EMPTY = {
  items: [] as Notification[],
  unreadCount: 0,
};

// closed here while the server may not know yet: a load racing the request must not bring them back
const closed = new Set<string>();

export const useNotificationsStore = create<NotificationsState>()(
  (set, get) => ({
    ...EMPTY,

    load: async () => {
      try {
        const page = await api.listNotifications({ limit: PAGE });
        const unread = page.items.filter(
          (item) => item.readAt === null && !closed.has(item.id),
        );
        const hidden = page.items.filter(
          (item) => item.readAt === null && closed.has(item.id),
        ).length;
        set({
          items: unread,
          unreadCount: Math.max(unread.length, page.unreadCount - hidden),
        });
      } catch {
        // offline: what is on screen stays, the next socket open asks again
      }
    },

    receive: (notification, unreadCount) => {
      if (closed.has(notification.id)) return;
      set((state) => {
        const items = [
          notification,
          ...state.items.filter((item) => item.id !== notification.id),
        ];
        return { items, unreadCount: Math.max(unreadCount, items.length) };
      });
    },

    close: async (id) => {
      const before = get();
      if (!before.items.some((item) => item.id === id)) return;
      closed.add(id);
      const items = before.items.filter((item) => item.id !== id);
      const unreadCount = Math.max(items.length, before.unreadCount - 1);
      set({ items, unreadCount });
      try {
        await api.markNotificationRead(id);
      } catch {
        // stays unread on the server: it comes back on the next start, never twice in this one
      }
      // the page ran out while the server holds more: bring the next ones
      if (items.length === 0 && unreadCount > 0) void get().load();
    },

    closeForActor: async (actorId) => {
      const targets = get().items.filter((item) => item.actor.id === actorId);
      await Promise.all(targets.map((item) => get().close(item.id)));
    },

    closeAll: async () => {
      const { items } = get();
      if (items.length === 0) return;
      for (const item of items) closed.add(item.id);
      set({ items: [], unreadCount: 0 });
      try {
        await api.markNotificationsRead();
      } catch {
        // as with one: back on the next start
      }
    },

    reset: () => {
      closed.clear();
      set(EMPTY);
    },
  }),
);

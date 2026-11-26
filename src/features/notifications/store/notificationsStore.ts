import { create } from "zustand";
import { api } from "@/shared/api";
import type { Notification } from "@/shared/contracts";

const PAGE = 30;

export interface NotificationsState {
  items: Notification[];
  /** unread in all pages, as the server counts them */
  unreadCount: number;
  status: "idle" | "loading" | "ready" | "failed";
  /** reads the newest page; answers what the server has (empty when it failed) */
  load: () => Promise<Notification[]>;
  /** one arrived over the socket */
  receive: (notification: Notification, unreadCount: number) => void;
  markAllRead: () => Promise<void>;
  dismiss: (id: string) => Promise<void>;
  reset: () => void;
}

const EMPTY = {
  items: [] as Notification[],
  unreadCount: 0,
  status: "idle" as const,
};

export const useNotificationsStore = create<NotificationsState>()(
  (set, get) => ({
    ...EMPTY,

    load: async () => {
      set((state) => ({
        status: state.items.length > 0 ? state.status : "loading",
      }));
      try {
        const page = await api.listNotifications({ limit: PAGE });
        set({
          items: page.items,
          unreadCount: page.unreadCount,
          status: "ready",
        });
        return page.items;
      } catch {
        set({ status: "failed" });
        return [];
      }
    },

    receive: (notification, unreadCount) =>
      set((state) => ({
        items: [
          notification,
          ...state.items.filter((item) => item.id !== notification.id),
        ],
        unreadCount,
        status: "ready",
      })),

    markAllRead: async () => {
      if (get().unreadCount === 0) return;
      const readAt = new Date().toISOString();
      set((state) => ({
        items: state.items.map((item) => ({
          ...item,
          readAt: item.readAt ?? readAt,
        })),
        unreadCount: 0,
      }));
      try {
        await api.markNotificationsRead();
      } catch {
        // the server still holds them as unread: ask again for the truth
        void get().load();
      }
    },

    dismiss: async (id) => {
      const before = get();
      const gone = before.items.find((item) => item.id === id);
      if (!gone) return;
      set({
        items: before.items.filter((item) => item.id !== id),
        unreadCount: gone.readAt ? before.unreadCount : before.unreadCount - 1,
      });
      try {
        await api.dismissNotification(id);
      } catch {
        set({ items: before.items, unreadCount: before.unreadCount });
      }
    },

    reset: () => set(EMPTY),
  }),
);

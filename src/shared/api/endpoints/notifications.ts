import { call } from "../call";
import type { ApiResponse } from "@/shared/contracts";

export type NotificationsAnswer = ApiResponse<"GET /v1/me/notifications">;

interface PageOptions {
  cursor?: string;
  limit?: number;
}

export const notificationsApi = {
  listNotifications(options: PageOptions = {}): Promise<NotificationsAnswer> {
    return call("GET /v1/me/notifications", { query: options });
  },

  async markNotificationsRead(): Promise<void> {
    await call("PATCH /v1/me/notifications", { body: { read: true } });
  },

  async markNotificationRead(notificationId: string): Promise<void> {
    await call("PATCH /v1/me/notifications/:notificationId", {
      params: { notificationId },
      body: { read: true },
    });
  },

  async dismissNotification(notificationId: string): Promise<void> {
    await call("DELETE /v1/me/notifications/:notificationId", {
      params: { notificationId },
    });
  },
};

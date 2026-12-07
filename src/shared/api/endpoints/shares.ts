import { call } from "../call";
import type { ApiBody, ApiResponse } from "@/shared/contracts";

export type SharedItem = Omit<ApiBody<"POST /v1/me/shares">, "userId">;

export const sharesApi = {
  async sendShare(userId: string, item: SharedItem): Promise<void> {
    await call("POST /v1/me/shares", { body: { userId, ...item } });
  },

  listShares(): Promise<ApiResponse<"GET /v1/me/shares">> {
    return call("GET /v1/me/shares", {});
  },

  async dismissShare(shareId: string): Promise<void> {
    await call("DELETE /v1/me/shares/:shareId", { params: { shareId } });
  },
};

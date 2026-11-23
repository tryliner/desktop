import { call } from "../call";
import type { ApiResponse } from "@/shared/contracts";

export type FriendsPageAnswer = ApiResponse<"GET /v1/me/friends">;
export type FriendRequestsAnswer = ApiResponse<"GET /v1/me/friend-requests">;
export type FriendRequestAnswer = ApiResponse<"POST /v1/me/friend-requests">;
export type ProfileFriendsAnswer = ApiResponse<"GET /v1/profiles/:ref/friends">;

interface PageOptions {
  cursor?: string;
  limit?: number;
}

export const friendsApi = {
  listFriends(options: PageOptions = {}): Promise<FriendsPageAnswer> {
    return call("GET /v1/me/friends", { query: options });
  },

  listFriendRequests(
    direction: "incoming" | "outgoing",
    options: PageOptions = {},
  ): Promise<FriendRequestsAnswer> {
    return call("GET /v1/me/friend-requests", {
      query: { direction, ...options },
    });
  },

  sendFriendRequest(userId: string): Promise<FriendRequestAnswer> {
    return call("POST /v1/me/friend-requests", { body: { userId } });
  },

  async cancelFriendRequest(userId: string): Promise<void> {
    await call("DELETE /v1/me/friend-requests/:userId", { params: { userId } });
  },

  acceptFriendRequest(userId: string) {
    return call("PUT /v1/me/friends/:userId", { params: { userId } });
  },

  async removeFriend(userId: string): Promise<void> {
    await call("DELETE /v1/me/friends/:userId", { params: { userId } });
  },

  listProfileFriends(
    ref: string,
    options: PageOptions = {},
  ): Promise<ProfileFriendsAnswer> {
    return call("GET /v1/profiles/:ref/friends", {
      params: { ref },
      query: options,
    });
  },
};

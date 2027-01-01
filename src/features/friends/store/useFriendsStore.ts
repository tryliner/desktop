import { api } from "@/shared/api";
import { realtimeClient } from "@/shared/realtime";
import type { FriendsApi, Page } from "../model/api";
import type { FriendEntry } from "../model/types";
import { createFriendsStore } from "./friendsStore";

const FRIENDS_PAGE = 50;
const REQUESTS_PAGE = 100;

export const friendsEvents = {
  onActionFailed: () => {},
  onChanged: () => {},
};

const withPresence = async (
  page: Page<FriendEntry>,
): Promise<Page<FriendEntry>> => {
  if (page.items.length === 0) return page;
  try {
    const { online } = await realtimeClient.request("presence.query", {
      userIds: page.items.map((entry) => entry.user.id),
    });
    const here = new Set(online);
    return {
      ...page,
      items: page.items.map((entry) => ({
        ...entry,
        online: here.has(entry.user.id),
      })),
    };
  } catch {
    return page;
  }
};

const liveApi: FriendsApi = {
  listFriends: async (cursor) =>
    withPresence(await api.listFriends({ cursor, limit: FRIENDS_PAGE })),
  listRequests: (direction) =>
    api.listFriendRequests(direction, { limit: REQUESTS_PAGE }),
  accept: async (userId) => {
    const answer = await api.acceptFriendRequest(userId);
    return { since: answer.since };
  },
  decline: (userId) => api.cancelFriendRequest(userId),
  cancel: (userId) => api.cancelFriendRequest(userId),
  remove: (userId) => api.removeFriend(userId),
};

export const useFriendsStore = createFriendsStore(liveApi, {
  onActionFailed: () => friendsEvents.onActionFailed(),
  onChanged: () => friendsEvents.onChanged(),
});

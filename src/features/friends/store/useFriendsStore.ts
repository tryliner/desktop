import { api } from "@/shared/api";
import type { FriendsApi } from "../model/api";
import { createFriendsStore } from "./friendsStore";

const FRIENDS_PAGE = 50;
const REQUESTS_PAGE = 100;

export const friendsEvents = {
  onActionFailed: () => {},
  onChanged: () => {},
};

const liveApi: FriendsApi = {
  listFriends: (cursor) => api.listFriends({ cursor, limit: FRIENDS_PAGE }),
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

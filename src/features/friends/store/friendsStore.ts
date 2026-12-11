import { create } from "zustand";
import type { FriendsApi } from "../model/api";
import type { FriendEntry, RequestEntry } from "../model/types";
import type { LoadStatus } from "../ui/PersonList";
import type { IncomingItem } from "../ui/RequestsPane";

export const ACCEPT_LINGER_MS = 4500;

export interface FriendsState {
  friends: FriendEntry[];
  friendsTotal: number;
  friendsCursor: string | null;
  friendsStatus: LoadStatus;
  incoming: IncomingItem[];
  incomingTotal: number;
  outgoing: RequestEntry[];
  requestsStatus: LoadStatus;
  load: () => Promise<void>;
  loadMoreFriends: () => Promise<void>;
  refreshPresence: () => Promise<void>;
  accept: (userId: string) => Promise<void>;
  undoAccept: (userId: string) => Promise<void>;
  decline: (userId: string) => Promise<void>;
  cancel: (userId: string) => Promise<void>;
  remove: (userId: string) => Promise<void>;
  reset: () => void;
}

interface Options {
  onActionFailed?: () => void;
  onChanged?: () => void;
}

const EMPTY = {
  friends: [] as FriendEntry[],
  friendsTotal: 0,
  friendsCursor: null as string | null,
  friendsStatus: "loading" as LoadStatus,
  incoming: [] as IncomingItem[],
  incomingTotal: 0,
  outgoing: [] as RequestEntry[],
  requestsStatus: "loading" as LoadStatus,
};

function insertAt<T>(list: T[], index: number, item: T): T[] {
  const next = [...list];
  next.splice(Math.min(index, next.length), 0, item);
  return next;
}

function withoutUser<T>(list: T[], userId: string, idOf: (item: T) => string) {
  return list.filter((item) => idOf(item) !== userId);
}

export function createFriendsStore(api: FriendsApi, options: Options = {}) {
  const busy = new Set<string>();
  const lingering = new Map<string, ReturnType<typeof setTimeout>>();
  let loadingMore = false;

  const fail = () => options.onActionFailed?.();
  const changed = () => options.onChanged?.();

  return create<FriendsState>()((set, get) => {
    const guarded = async (userId: string, run: () => Promise<void>) => {
      if (busy.has(userId)) return;
      busy.add(userId);
      try {
        await run();
      } finally {
        busy.delete(userId);
      }
    };

    const clearLinger = (userId: string) => {
      const timer = lingering.get(userId);
      if (timer) clearTimeout(timer);
      lingering.delete(userId);
    };

    return {
      ...EMPTY,

      load: async () => {
        set((state) => ({
          friendsStatus:
            state.friends.length > 0 ? state.friendsStatus : "loading",
          requestsStatus:
            state.incoming.length + state.outgoing.length > 0
              ? state.requestsStatus
              : "loading",
        }));
        const [friends, incoming, outgoing] = await Promise.allSettled([
          api.listFriends(),
          api.listRequests("incoming"),
          api.listRequests("outgoing"),
        ]);
        set((state) => {
          const keptAccepted = state.incoming.filter((item) => item.accepted);
          return {
            ...(friends.status === "fulfilled"
              ? {
                  friends: friends.value.items,
                  friendsTotal: friends.value.total,
                  friendsCursor: friends.value.nextCursor,
                  friendsStatus: "ready" as const,
                }
              : { friendsStatus: "failed" as const }),
            ...(incoming.status === "fulfilled" &&
            outgoing.status === "fulfilled"
              ? {
                  incoming: [
                    ...keptAccepted,
                    ...incoming.value.items
                      .filter(
                        (entry) =>
                          !keptAccepted.some(
                            (item) => item.entry.user.id === entry.user.id,
                          ),
                      )
                      .map((entry) => ({ entry, accepted: false })),
                  ],
                  incomingTotal: incoming.value.total,
                  outgoing: outgoing.value.items,
                  requestsStatus: "ready" as const,
                }
              : { requestsStatus: "failed" as const }),
          };
        });
      },

      loadMoreFriends: async () => {
        const cursor = get().friendsCursor;
        if (!cursor || loadingMore) return;
        loadingMore = true;
        try {
          const page = await api.listFriends(cursor);
          set((state) => {
            const known = new Set(state.friends.map((f) => f.user.id));
            return {
              friends: [
                ...state.friends,
                ...page.items.filter((f) => !known.has(f.user.id)),
              ],
              friendsTotal: page.total,
              friendsCursor: page.nextCursor,
            };
          });
        } catch {
          set({ friendsCursor: cursor });
        } finally {
          loadingMore = false;
        }
      },

      refreshPresence: async () => {
        try {
          const page = await api.listFriends();
          const online = new Map(
            page.items.map((f) => [f.user.id, Boolean(f.online)]),
          );
          set((state) => ({
            friends: state.friends.map((f) =>
              online.has(f.user.id)
                ? { ...f, online: online.get(f.user.id) }
                : f,
            ),
          }));
        } catch {
          return;
        }
      },

      accept: (userId) =>
        guarded(userId, async () => {
          const index = get().incoming.findIndex(
            (i) => i.entry.user.id === userId && !i.accepted,
          );
          if (index < 0) return;
          const item = get().incoming[index]!;
          const optimistic: FriendEntry = {
            user: item.entry.user,
            since: new Date().toISOString(),
          };
          set((state) => ({
            incoming: withoutUser(
              state.incoming,
              userId,
              (i) => i.entry.user.id,
            ),
            incomingTotal: Math.max(0, state.incomingTotal - 1),
            friends: [
              optimistic,
              ...withoutUser(state.friends, userId, (f) => f.user.id),
            ],
            friendsTotal: state.friendsTotal + 1,
          }));
          try {
            const answer = await api.accept(userId);
            set((state) => ({
              friends: state.friends.map((f) =>
                f.user.id === userId ? { ...f, since: answer.since } : f,
              ),
            }));
            changed();
          } catch {
            set((state) => ({
              incoming: insertAt(state.incoming, index, item),
              incomingTotal: state.incomingTotal + 1,
              friends: withoutUser(state.friends, userId, (f) => f.user.id),
              friendsTotal: Math.max(0, state.friendsTotal - 1),
            }));
            fail();
          }
        }),

      undoAccept: (userId) =>
        guarded(userId, async () => {
          const state = get();
          const marker = state.incoming.find(
            (i) => i.entry.user.id === userId && i.accepted,
          );
          if (!marker) return;
          const friendIndex = state.friends.findIndex(
            (f) => f.user.id === userId,
          );
          const friend = state.friends[friendIndex];
          clearLinger(userId);
          set({
            incoming: withoutUser(
              state.incoming,
              userId,
              (i) => i.entry.user.id,
            ),
            friends: withoutUser(state.friends, userId, (f) => f.user.id),
            friendsTotal: Math.max(0, state.friendsTotal - 1),
          });
          try {
            await api.remove(userId);
            changed();
          } catch {
            set((current) => ({
              incoming: insertAt(current.incoming, 0, marker),
              friends: friend
                ? insertAt(current.friends, friendIndex, friend)
                : current.friends,
              friendsTotal: current.friendsTotal + 1,
            }));
            fail();
          }
        }),

      decline: (userId) =>
        guarded(userId, async () => {
          const state = get();
          const index = state.incoming.findIndex(
            (i) => i.entry.user.id === userId && !i.accepted,
          );
          const item = state.incoming[index];
          if (!item) return;
          set({
            incoming: withoutUser(
              state.incoming,
              userId,
              (i) => i.entry.user.id,
            ),
            incomingTotal: Math.max(0, state.incomingTotal - 1),
          });
          try {
            await api.decline(userId);
            changed();
          } catch {
            set((current) => ({
              incoming: insertAt(current.incoming, index, item),
              incomingTotal: current.incomingTotal + 1,
            }));
            fail();
          }
        }),

      cancel: (userId) =>
        guarded(userId, async () => {
          const state = get();
          const index = state.outgoing.findIndex((r) => r.user.id === userId);
          const entry = state.outgoing[index];
          if (!entry) return;
          set({
            outgoing: withoutUser(state.outgoing, userId, (r) => r.user.id),
          });
          try {
            await api.cancel(userId);
          } catch {
            set((current) => ({
              outgoing: insertAt(current.outgoing, index, entry),
            }));
            fail();
          }
        }),

      remove: (userId) =>
        guarded(userId, async () => {
          const state = get();
          const index = state.friends.findIndex((f) => f.user.id === userId);
          const entry = state.friends[index];
          if (!entry) return;
          set({
            friends: withoutUser(state.friends, userId, (f) => f.user.id),
            friendsTotal: Math.max(0, state.friendsTotal - 1),
          });
          try {
            await api.remove(userId);
            changed();
          } catch {
            set((current) => ({
              friends: insertAt(current.friends, index, entry),
              friendsTotal: current.friendsTotal + 1,
            }));
            fail();
          }
        }),

      reset: () => {
        for (const timer of lingering.values()) clearTimeout(timer);
        lingering.clear();
        set({ ...EMPTY });
      },
    };
  });
}

export type FriendsStore = ReturnType<typeof createFriendsStore>;

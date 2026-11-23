import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FriendsApi } from "../model/api";
import type { FriendEntry, RequestEntry } from "../model/types";
import { ACCEPT_LINGER_MS, createFriendsStore } from "./friendsStore";

const person = (id: string) => ({ id, username: id, displayName: id });
const friend = (id: string, since = "2026-01-01T00:00:00Z"): FriendEntry => ({
  user: person(id),
  since,
});
const request = (id: string): RequestEntry => ({
  user: person(id),
  createdAt: "2026-11-20T00:00:00Z",
});

function fakeApi(overrides: Partial<FriendsApi> = {}): FriendsApi {
  return {
    listFriends: vi.fn(async () => ({
      items: [friend("a"), friend("b")],
      nextCursor: null,
      total: 2,
    })),
    listRequests: vi.fn(async (direction) => ({
      items:
        direction === "incoming"
          ? [request("x"), request("y")]
          : [request("z")],
      nextCursor: null,
      total: direction === "incoming" ? 2 : 1,
    })),
    accept: vi.fn(async () => ({ since: "2026-11-21T10:00:00Z" })),
    decline: vi.fn(async () => undefined),
    cancel: vi.fn(async () => undefined),
    remove: vi.fn(async () => undefined),
    ...overrides,
  };
}

async function loaded(api: FriendsApi, hooks = {}) {
  const store = createFriendsStore(api, hooks);
  await store.getState().load();
  return store;
}

const ids = (list: { user: { id: string } }[]) => list.map((x) => x.user.id);

describe("friends store", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("loads friends and both request lists", async () => {
    const store = await loaded(fakeApi());
    const state = store.getState();
    expect(ids(state.friends)).toEqual(["a", "b"]);
    expect(state.friendsTotal).toBe(2);
    expect(state.incoming.map((i) => i.entry.user.id)).toEqual(["x", "y"]);
    expect(state.incomingTotal).toBe(2);
    expect(ids(state.outgoing)).toEqual(["z"]);
    expect(state.friendsStatus).toBe("ready");
    expect(state.requestsStatus).toBe("ready");
  });

  it("marks a failed load without wiping what was shown", async () => {
    const api = fakeApi();
    const store = await loaded(api);
    api.listFriends = vi.fn(async () => {
      throw new Error("down");
    });
    await store.getState().load();
    expect(store.getState().friendsStatus).toBe("failed");
    expect(ids(store.getState().friends)).toEqual(["a", "b"]);
  });

  it("accepts at once and drops the request immediately", async () => {
    const onChanged = vi.fn();
    const api = fakeApi();
    const store = await loaded(api, { onChanged });
    const pending = store.getState().accept("x");
    const during = store.getState();
    expect(during.incoming.map((i) => i.entry.user.id)).toEqual(["y"]);
    expect(ids(during.friends)[0]).toBe("x");
    expect(during.friendsTotal).toBe(3);
    expect(during.incomingTotal).toBe(1);
    await pending;
    expect(store.getState().friends[0]?.since).toBe("2026-11-21T10:00:00Z");
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it("rolls an accept back and tells the user when it fails", async () => {
    const onActionFailed = vi.fn();
    const store = await loaded(
      fakeApi({
        accept: vi.fn(async () => {
          throw new Error("no");
        }),
      }),
      { onActionFailed },
    );
    await store.getState().accept("x");
    const state = store.getState();
    expect(state.incoming[0]).toMatchObject({
      entry: { user: { id: "x" } },
      accepted: false,
    });
    expect(ids(state.friends)).toEqual(["a", "b"]);
    expect(state.friendsTotal).toBe(2);
    expect(state.incomingTotal).toBe(2);
    expect(onActionFailed).toHaveBeenCalledTimes(1);
  });

  it("declines, cancels and removes instantly and puts them back on failure", async () => {
    const onActionFailed = vi.fn();
    const refuse = vi.fn(async () => {
      throw new Error("no");
    });
    const store = await loaded(
      fakeApi({ decline: refuse, cancel: refuse, remove: refuse }),
      { onActionFailed },
    );
    await store.getState().decline("y");
    await store.getState().cancel("z");
    await store.getState().remove("a");
    const state = store.getState();
    expect(state.incoming.map((i) => i.entry.user.id)).toEqual(["x", "y"]);
    expect(ids(state.outgoing)).toEqual(["z"]);
    expect(ids(state.friends)).toEqual(["a", "b"]);
    expect(state.friendsTotal).toBe(2);
    expect(onActionFailed).toHaveBeenCalledTimes(3);
  });

  it("applies a successful decline, cancel and remove", async () => {
    const store = await loaded(fakeApi());
    await store.getState().decline("x");
    await store.getState().cancel("z");
    await store.getState().remove("b");
    const state = store.getState();
    expect(state.incoming.map((i) => i.entry.user.id)).toEqual(["y"]);
    expect(state.incomingTotal).toBe(1);
    expect(state.outgoing).toEqual([]);
    expect(ids(state.friends)).toEqual(["a"]);
    expect(state.friendsTotal).toBe(1);
  });

  it("ignores a second press while the first is still running", async () => {
    const api = fakeApi();
    const store = await loaded(api);
    await Promise.all([
      store.getState().accept("x"),
      store.getState().accept("x"),
    ]);
    expect(api.accept).toHaveBeenCalledTimes(1);
  });

  it("loads the next page of friends without repeating anyone", async () => {
    const api = fakeApi({
      listFriends: vi.fn(async (cursor?: string) =>
        cursor
          ? { items: [friend("b"), friend("c")], nextCursor: null, total: 3 }
          : { items: [friend("a"), friend("b")], nextCursor: "next", total: 3 },
      ),
    });
    const store = await loaded(api);
    await store.getState().loadMoreFriends();
    expect(ids(store.getState().friends)).toEqual(["a", "b", "c"]);
    expect(store.getState().friendsCursor).toBeNull();
    await store.getState().loadMoreFriends();
    expect(api.listFriends).toHaveBeenCalledTimes(2);
  });
});

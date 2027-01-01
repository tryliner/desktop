import { describe, expect, it } from "vitest";
import type { FriendEntry } from "../model/types";
import { extendRanks, orderByRank, sortOnlineFirst } from "./order";

const friend = (id: string, online = false): FriendEntry => ({
  user: { id },
  since: "2026-01-01T00:00:00.000Z",
  online,
});

const ids = (entries: FriendEntry[]) => entries.map((entry) => entry.user.id);

describe("sortOnlineFirst", () => {
  it("puts online friends first and keeps the order inside each group", () => {
    const sorted = sortOnlineFirst([
      friend("a"),
      friend("b", true),
      friend("c"),
      friend("d", true),
    ]);
    expect(ids(sorted)).toEqual(["b", "d", "a", "c"]);
  });
});

describe("extendRanks", () => {
  it("ranks the first list online first", () => {
    const list = [friend("a"), friend("b", true), friend("c", true)];
    const ranks = extendRanks(list, new Map());
    expect(ids(orderByRank(list, ranks))).toEqual(["b", "c", "a"]);
  });

  it("does not move anyone when presence flips later", () => {
    const first = [friend("a"), friend("b", true), friend("c")];
    const ranks = extendRanks(first, new Map());
    const flipped = [friend("a", true), friend("b"), friend("c", true)];
    const again = extendRanks(flipped, ranks);
    expect(ids(orderByRank(flipped, again))).toEqual(["b", "a", "c"]);
  });

  it("puts a friend added at the front of the store first", () => {
    const first = [friend("a", true), friend("b")];
    const ranks = extendRanks(first, new Map());
    const withNew = [friend("n"), ...first];
    const again = extendRanks(withNew, ranks);
    expect(ids(orderByRank(withNew, again))).toEqual(["n", "a", "b"]);
  });

  it("appends a next page online first after everyone already shown", () => {
    const first = [friend("a", true), friend("b")];
    const ranks = extendRanks(first, new Map());
    const withPage = [...first, friend("c"), friend("d", true)];
    const again = extendRanks(withPage, ranks);
    expect(ids(orderByRank(withPage, again))).toEqual(["a", "b", "d", "c"]);
  });

  it("drops a removed friend from the order", () => {
    const first = [friend("a", true), friend("b"), friend("c")];
    const ranks = extendRanks(first, new Map());
    const left = [first[0]!, first[2]!];
    expect(ids(orderByRank(left, extendRanks(left, ranks)))).toEqual([
      "a",
      "c",
    ]);
  });
});

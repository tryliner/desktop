import type { FriendEntry } from "../model/types";

export type Ranks = ReadonlyMap<string, number>;

export function sortOnlineFirst<T extends { online?: boolean }>(
  items: readonly T[],
): T[] {
  return [
    ...items.filter((item) => item.online),
    ...items.filter((item) => !item.online),
  ];
}

export function extendRanks(
  friends: readonly FriendEntry[],
  known: Ranks,
): Map<string, number> {
  const next = new Map(known);
  const fresh = friends.filter((entry) => !known.has(entry.user.id));
  if (fresh.length === 0) return next;

  if (known.size === 0) {
    sortOnlineFirst(fresh).forEach((entry, index) =>
      next.set(entry.user.id, index),
    );
    return next;
  }

  const ranks = [...known.values()];
  const low = Math.min(...ranks);
  const high = Math.max(...ranks);
  const firstKnown = friends.findIndex((entry) => known.has(entry.user.id));
  const front = fresh.filter(
    (entry) => friends.indexOf(entry) < firstKnown && firstKnown >= 0,
  );
  const back = sortOnlineFirst(fresh.filter((entry) => !front.includes(entry)));

  front.forEach((entry, index) =>
    next.set(entry.user.id, low - front.length + index),
  );
  back.forEach((entry, index) => next.set(entry.user.id, high + 1 + index));
  return next;
}

export function orderByRank<T extends { user: { id: string } }>(
  friends: readonly T[],
  ranks: Ranks,
): T[] {
  return friends
    .filter((entry) => ranks.has(entry.user.id))
    .sort((a, b) => ranks.get(a.user.id)! - ranks.get(b.user.id)!);
}

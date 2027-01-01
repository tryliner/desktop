const keyOf = (userId: string) => `liner.friends.count:${userId}`;

export function recallFriendCount(userId: string | undefined): number | null {
  try {
    const kept = userId && localStorage.getItem(keyOf(userId));
    return kept ? Number(kept) || 0 : null;
  } catch {
    return null;
  }
}

export function rememberFriendCount(userId: string, count: number): void {
  try {
    localStorage.setItem(keyOf(userId), String(count));
  } catch {
    return;
  }
}

const profileListeners = new Set<(username: string) => void>();
const ownProfileListeners = new Set<() => void>();

export function requestOpenProfile(username: string): void {
  if (!username) return;
  for (const listener of profileListeners) listener(username);
}

export function onOpenProfileRequest(
  handler: (username: string) => void,
): () => void {
  profileListeners.add(handler);
  return () => {
    profileListeners.delete(handler);
  };
}

export function requestOpenOwnProfile(): void {
  for (const listener of ownProfileListeners) listener();
}

export function onOpenOwnProfileRequest(handler: () => void): () => void {
  ownProfileListeners.add(handler);
  return () => {
    ownProfileListeners.delete(handler);
  };
}

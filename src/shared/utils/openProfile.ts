const OPEN_PROFILE_EVENT = "liner:open-profile";

export function requestOpenProfile(username: string): void {
  window.dispatchEvent(
    new CustomEvent<string>(OPEN_PROFILE_EVENT, { detail: username }),
  );
}

export function onOpenProfileRequest(
  handler: (username: string) => void,
): () => void {
  const listener = (event: Event) => {
    const username = (event as CustomEvent<string>).detail;
    if (typeof username === "string" && username) handler(username);
  };
  window.addEventListener(OPEN_PROFILE_EVENT, listener);
  return () => window.removeEventListener(OPEN_PROFILE_EVENT, listener);
}

const OPEN_OWN_PROFILE_EVENT = "liner:open-own-profile";

export function requestOpenOwnProfile(): void {
  window.dispatchEvent(new Event(OPEN_OWN_PROFILE_EVENT));
}

export function onOpenOwnProfileRequest(handler: () => void): () => void {
  window.addEventListener(OPEN_OWN_PROFILE_EVENT, handler);
  return () => window.removeEventListener(OPEN_OWN_PROFILE_EVENT, handler);
}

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

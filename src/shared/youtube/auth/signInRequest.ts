const BOT_CHECK_PATTERN =
  /confirm you.re not a bot|LOGIN_REQUIRED|sign-in is required/i;

export function isBotCheckError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return BOT_CHECK_PATTERN.test(message);
}

let declinedThisSession = false;

export function declineYoutubeSignIn(): void {
  declinedThisSession = true;
}

export function isYoutubeSignInDeclined(): boolean {
  return declinedThisSession;
}

const signInListeners = new Set<() => void>();
const authListeners = new Set<() => void>();

function subscribe(
  listeners: Set<() => void>,
  listener: () => void,
): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function requestYoutubeSignIn(): void {
  for (const listener of signInListeners) listener();
}

export function notifyYoutubeAuthChanged(): void {
  for (const listener of authListeners) listener();
}

export function onYoutubeSignInRequested(listener: () => void): () => void {
  return subscribe(signInListeners, listener);
}

export function onYoutubeAuthChanged(listener: () => void): () => void {
  return subscribe(authListeners, listener);
}

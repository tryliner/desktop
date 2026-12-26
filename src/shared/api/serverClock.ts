let offsetMs = 0;

/** learns how far this computer's clock is off from a response's Date header */
export function syncServerClock(serverTime: string | number | null): void {
  if (serverTime === null) return;
  const serverMs = new Date(serverTime).getTime();
  if (serverMs > 0) offsetMs = serverMs - Date.now();
}

export function serverNow(): number {
  return Date.now() + offsetMs;
}

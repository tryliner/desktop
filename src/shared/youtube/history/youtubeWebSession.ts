import { useSyncExternalStore } from "react";

type WebSessionBridge = NonNullable<
  NonNullable<Window["linerElectron"]>["youtubeWebSession"]
>;

let connected = false;
const listeners = new Set<() => void>();

function bridge(): WebSessionBridge | null {
  if (typeof window === "undefined") return null;
  return window.linerElectron?.youtubeWebSession ?? null;
}

function setConnected(next: boolean): boolean {
  if (next !== connected) {
    connected = next;
    for (const listener of listeners) listener();
  }
  return connected;
}

export function isYoutubeWebConnected(): boolean {
  return connected;
}

export async function refreshYoutubeWebSession(): Promise<boolean> {
  const api = bridge();
  if (!api) return setConnected(false);
  return setConnected((await api.status()).connected);
}

export async function connectYoutubeWebSession(
  pastedHeaders: string,
): Promise<boolean> {
  const api = bridge();
  if (!api)
    throw new Error("The YouTube Music web session needs the desktop app.");
  return setConnected((await api.connect(pastedHeaders)).connected);
}

export async function disconnectYoutubeWebSession(): Promise<void> {
  const api = bridge();
  if (api) await api.disconnect();
  setConnected(false);
}

export function useYoutubeWebConnected(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => connected,
  );
}

export function requestWebPlayer(
  videoId: string,
  cpn: string,
  clientVersion: string,
): Promise<unknown> {
  const api = bridge();
  if (!api)
    throw new Error("The YouTube Music web session needs the desktop app.");
  return api.player({ videoId, cpn, clientVersion });
}

export function sendWebPing(url: string, clientVersion: string): Promise<void> {
  const api = bridge();
  if (!api)
    throw new Error("The YouTube Music web session needs the desktop app.");
  return api.ping({ url, clientVersion });
}

void refreshYoutubeWebSession().catch(() => undefined);

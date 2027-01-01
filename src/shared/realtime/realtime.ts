import { getAuthSession, getValidAccessToken } from "@/shared/api/auth-session";
import { getApiBaseUrl } from "@/shared/api/baseUrl";
import { APP_VERSION } from "@/shared/config/version";
import { createNowPlayingStore } from "./nowPlayingStore";
import { WS_PATH } from "./protocol";
import { RealtimeClient } from "./realtimeClient";
import { SyncEngine } from "./syncEngine";
import { localSyncStorage } from "./syncStorage";
import { Watcher } from "./watcher";

function getPlatform(): string {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("win")) return "windows";
  if (ua.includes("mac")) return "macos";
  if (ua.includes("linux")) return "linux";
  return "desktop";
}

/** `https://api.example` → `wss://api.example/v1/realtime/ws` */
export function realtimeUrl(apiBaseUrl: string): string {
  return `${apiBaseUrl.replace(/^http/, "ws")}${WS_PATH}`;
}

/** The desktop's one realtime socket. Started by `useRealtimeSync`. */
export const realtimeClient = new RealtimeClient({
  url: () => (getAuthSession() ? realtimeUrl(getApiBaseUrl()) : null),
  token: () => getValidAccessToken(),
  signedIn: () => getAuthSession() !== null,
  device: { platform: getPlatform(), clientVersion: APP_VERSION.slice(0, 32) },
});

/** Profiles this desktop watches for what they play. */
export const nowPlaying = createNowPlayingStore(realtimeClient);

export const sync = new SyncEngine(
  realtimeClient,
  localSyncStorage(() => getAuthSession()?.user.id ?? null),
);

export const watcher = new Watcher(realtimeClient);

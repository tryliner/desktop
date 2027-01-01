import { useSyncExternalStore } from "react";
import type { PlaybackCommand } from "@/shared/realtime/protocol";
import { realtimeClient } from "@/shared/realtime/realtime";
import { playerEngine } from "../engine/playerEngine";
import { usePlayerStore } from "../store/playerStore";
import { hasOthers } from "./devices";
import { DesktopPlayer } from "./desktopPlayer";
import { PlaybackLink, type LinkView } from "./playbackLink";

const TICK_MS = 250;
const GONE_MS = 3_000;
const DEVICE_KEY = "liner_playback_device";

const player = new DesktopPlayer();

export const playbackLink = new PlaybackLink(
  {
    request: (type, payload) => realtimeClient.request(type, payload),
    on: (event, listener) => realtimeClient.on(event, listener),
    onOpen: (listener) => realtimeClient.onOpen(listener),
    onClose: (listener) => {
      let open = realtimeClient.state === "open";
      return realtimeClient.onState((state) => {
        if (open && state !== "open") listener();
        open = state === "open";
      });
    },
    serverNow: () => realtimeClient.serverNow(),
  },
  player,
);

const remotePlayer = {
  command: (command: PlaybackCommand) => playbackLink.command(command),
  sound: () => playbackLink.sound,
  load: () => {
    const snapshot = player.snapshot();
    if (snapshot) playbackLink.load(snapshot);
  },
};

async function readDevice(): Promise<{ id: string; name?: string }> {
  const known = await window.linerElectron
    ?.getPlaybackDevice?.()
    .catch(() => null);
  if (known) return known;
  const stored = localStorage.getItem(DEVICE_KEY) ?? crypto.randomUUID();
  localStorage.setItem(DEVICE_KEY, stored);
  return { id: stored };
}

let near = false;
let leaving: ReturnType<typeof setTimeout> | undefined;
const nearListeners = new Set<() => void>();

function setNear(next: boolean): void {
  clearTimeout(leaving);
  leaving = undefined;
  if (near === next) return;
  near = next;
  for (const listener of nearListeners) listener();
}

function notice(): void {
  if (hasOthers(playbackLink.view)) setNear(true);
  else if (near) leaving ??= setTimeout(() => setNear(false), GONE_MS);
}

const watchNear = (listener: () => void) => {
  nearListeners.add(listener);
  return () => nearListeners.delete(listener);
};

export function useOutputNear(): boolean {
  const { role } = usePlaybackLink();
  const others = useSyncExternalStore(watchNear, () => near);
  return others || role === "remote";
}

export function startPlaybackLink(): () => void {
  let stopped = false;
  let ticker: ReturnType<typeof setInterval> | undefined;
  const follow = () => {
    const { remote } = playbackLink;
    notice();
    playerEngine.setRemote(remote ? remotePlayer : null);
    if (!remote) {
      clearInterval(ticker);
      ticker = undefined;
    } else {
      ticker ??= setInterval(() => {
        const store = usePlayerStore.getState();
        if (store.status === "playing")
          store.setPosition(playbackLink.positionMs());
      }, TICK_MS);
    }
  };
  const offLink = playbackLink.subscribe(follow);
  const offPlayer = usePlayerStore.subscribe(() => playbackLink.changed());
  const quit = () => playbackLink.quit();
  window.addEventListener("beforeunload", quit);
  void readDevice().then(({ id, name }) => {
    if (stopped) return;
    playbackLink.start({
      kind: "desktop",
      deviceId: id,
      instanceId: crypto.randomUUID(),
      ...(name ? { name: name.slice(0, 64) } : {}),
    });
  });
  return () => {
    stopped = true;
    offLink();
    offPlayer();
    clearInterval(ticker);
    window.removeEventListener("beforeunload", quit);
    playbackLink.reset();
    playerEngine.setRemote(null);
  };
}

export function usePlaybackLink(): LinkView {
  return useSyncExternalStore(
    playbackLink.subscribe,
    () => playbackLink.view,
    () => playbackLink.view,
  );
}

export type { LinkNotice, LinkView } from "./playbackLink";

// The only way the UI talks to the native host. Types come from crates/app.

import type { Action } from "./generated/Action";
import type { Event } from "./generated/Event";
import type { PlayerState } from "./generated/PlayerState";
import type { Request } from "./generated/Request";
import type { WindowAction } from "./generated/WindowAction";
import type { WindowState } from "./generated/WindowState";

declare global {
  interface Window {
    liner?: {
      send: (message: string) => void;
      receive?: (event: Event) => void;
    };
  }
}

let nextId = 1;

function send(request: Request): void {
  window.liner?.send(JSON.stringify(request));
}

/** False in a plain browser, where there is no host to talk to. */
export function hasHost(): boolean {
  return window.liner !== undefined;
}

// The renderer has one receive slot. Window controls and the player can
// mount independently and must not replace each other's subscriptions.
type Listener = (event: Event) => void;
const listeners = new WeakMap<NonNullable<Window["liner"]>, Set<Listener>>();

function listen(listener: Listener): () => void {
  const host = window.liner;
  if (!host) return () => {};
  const active = listeners.get(host) ?? new Set<Listener>();
  if (!active.size) {
    listeners.set(host, active);
    host.receive = (event) => {
      for (const receive of active) receive(event);
    };
  }
  active.add(listener);
  return () => {
    active.delete(listener);
    if (!active.size) host.receive = undefined;
  };
}

export function windowAction(action: WindowAction): void {
  send({ type: "window", action });
}

export function watchWindow(onState: (state: WindowState) => void): () => void {
  const stop = listen((event) => {
    if (event.type === "window") onState(event.state);
  });
  windowAction({ type: "getState" });
  return stop;
}

type PlayerWatcher = {
  onState: (state: PlayerState) => void;
  onOutputs?: (event: Extract<Event, { type: "outputs" }>) => void;
};

type PlayerFeed = {
  watchers: Set<PlayerWatcher>;
  latest?: { state: PlayerState; receivedAt: number };
  stop: () => void;
};

// Rust treats subscribe as a page reload and invalidates pending device
// requests. Share one subscription across the player and settings views.
const players = new WeakMap<NonNullable<Window["liner"]>, PlayerFeed>();

function openPlayerFeed(): PlayerFeed {
  const watchers = new Set<PlayerWatcher>();
  const stop = listen((event) => {
    if (event.type === "window") return;
    if (event.type === "outputs") {
      for (const watcher of watchers) watcher.onOutputs?.(event);
      return;
    }
    const { state } = event;
    if (feed.latest && state.rev <= feed.latest.state.rev) return;
    feed.latest = { state, receivedAt: performance.now() };
    // after a reload our ids must not look already handled
    nextId = Math.max(nextId, state.ack + 1);
    // A view added during this dispatch receives the replay below instead.
    const current = [...watchers];
    for (const watcher of current) {
      if (watchers.has(watcher)) watcher.onState(state);
    }
  });
  const feed: PlayerFeed = { watchers, stop };
  return feed;
}

/** Calls `onState` with the current state, then with every newer one. */
export function watchPlayer(
  onState: PlayerWatcher["onState"],
  onOutputs?: PlayerWatcher["onOutputs"],
): () => void {
  const host = window.liner;
  if (!host) return () => {};
  const feed = players.get(host) ?? openPlayerFeed();
  const watcher = { onState, onOutputs };
  feed.watchers.add(watcher);
  if (feed.watchers.size === 1) {
    players.set(host, feed);
    send({ type: "subscribe" });
  } else if (feed.latest) {
    // The original anchor was already aged when the snapshot arrived.
    const { state, receivedAt } = feed.latest;
    const ageMs = state.anchor.ageMs + (performance.now() - receivedAt);
    onState({ ...state, anchor: { ...state.anchor, ageMs } });
  }
  return () => {
    if (feed.watchers.delete(watcher) && !feed.watchers.size) {
      players.delete(host);
      feed.stop();
    }
  };
}

/** Request the currently available audio devices for the active watcher. */
export function listOutputs(): void {
  send({ type: "listOutputs" });
}

/** Returns the id that shows up in `state.ack` once the host handled it. */
export function sendAction(action: Action): number {
  const id = nextId++;
  send({ type: "command", id, action });
  return id;
}

/** Where the track is now, given when the state arrived. */
export function positionMs(
  state: PlayerState,
  receivedAt: number,
  now = performance.now(),
): number {
  const { positionMs, ageMs, rate } = state.anchor;
  return positionMs + (ageMs + now - receivedAt) * rate;
}

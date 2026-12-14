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

/** Calls `onState` with the current state, then with every newer one. */
export function watchPlayer(
  onState: (state: PlayerState) => void,
  onOutputs?: (event: Extract<Event, { type: "outputs" }>) => void,
): () => void {
  let rev = -1;
  const stop = listen((event) => {
    if (event.type === "window") return;
    if (event.type === "outputs") {
      onOutputs?.(event);
      return;
    }
    const { state } = event;
    if (state.rev <= rev) return;
    rev = state.rev;
    // after a reload our ids must not look already handled
    nextId = Math.max(nextId, state.ack + 1);
    onState(state);
  });
  send({ type: "subscribe" });
  return stop;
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

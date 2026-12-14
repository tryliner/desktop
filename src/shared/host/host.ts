// The only way the UI talks to the native host. Types come from crates/app.

import type { Action } from "./generated/Action";
import type { Event } from "./generated/Event";
import type { PlayerState } from "./generated/PlayerState";
import type { Request } from "./generated/Request";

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

/** Calls `onState` with the current state, then with every newer one. */
export function watchPlayer(
  onState: (state: PlayerState) => void,
  onOutputs?: (event: Extract<Event, { type: "outputs" }>) => void,
): () => void {
  const host = window.liner;
  if (!host) return () => {};
  let rev = -1;
  host.receive = (event) => {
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
  };
  send({ type: "subscribe" });
  return () => {
    host.receive = undefined;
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

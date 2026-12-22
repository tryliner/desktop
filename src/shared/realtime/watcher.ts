import type { WatchKind, WatchTarget } from "./protocol";
import type { RealtimeClient } from "./realtimeClient";

const SPREAD_MS = 1_000;

type WatchClient = Pick<RealtimeClient, "on" | "onOpen" | "request">;

interface Watched {
  target: WatchTarget;
  listeners: Set<() => void>;
  epoch: string | null;
  version: number;
  missed: boolean;
  timer: ReturnType<typeof setTimeout> | null;
}

export class Watcher {
  private readonly watched = new Map<string, Watched>();

  constructor(
    private readonly client: WatchClient,
    private readonly random: () => number = Math.random,
  ) {
    client.onOpen(() => {
      for (const entry of this.watched.values()) void this.subscribe(entry);
    });
    client.on("watch.changed", ({ kind, id, epoch, version }) => {
      const entry = this.watched.get(`${kind}:${id}`);
      if (entry) this.advance(entry, epoch, version);
    });
  }

  watch(kind: WatchKind, id: string, listener: () => void): () => void {
    const key = `${kind}:${id}`;
    let entry = this.watched.get(key);
    if (!entry) {
      entry = {
        target: { kind, id },
        listeners: new Set(),
        epoch: null,
        version: 0,
        missed: false,
        timer: null,
      };
      this.watched.set(key, entry);
      void this.subscribe(entry);
    }
    const current = entry;
    current.listeners.add(listener);
    return () => {
      current.listeners.delete(listener);
      if (current.listeners.size > 0 || this.watched.get(key) !== current)
        return;
      if (current.timer) clearTimeout(current.timer);
      this.watched.delete(key);
      void this.client.request("watch.remove", current.target).catch(() => {});
    };
  }

  private async subscribe(entry: Watched): Promise<void> {
    try {
      const stamp = await this.client.request("watch.add", entry.target);
      if (entry.missed) this.notify(entry);
      entry.missed = false;
      if (entry.epoch === null) {
        entry.epoch = stamp.epoch;
        entry.version = stamp.version;
      } else {
        this.advance(entry, stamp.epoch, stamp.version);
      }
    } catch {
      entry.missed = entry.epoch === null;
    }
  }

  private advance(entry: Watched, epoch: string, version: number): void {
    if (epoch === entry.epoch && version <= entry.version) return;
    entry.epoch = epoch;
    entry.version = version;
    this.notify(entry);
  }

  private notify(entry: Watched): void {
    if (entry.timer) return;
    entry.timer = setTimeout(() => {
      entry.timer = null;
      for (const listener of entry.listeners) listener();
    }, this.random() * SPREAD_MS);
  }
}

import type { ServerEventMap, SyncChange, SyncTopic } from "./protocol";
import type { RealtimeClient } from "./realtimeClient";

const RETRY_START_MS = 2_000;
const RETRY_MAX_MS = 120_000;

export type SyncHandler = (change: SyncChange | null) => unknown;

export interface SyncSnapshot {
  epoch: string;
  versions: Partial<Record<SyncTopic, number>>;
}

export interface SyncStorage {
  read: () => SyncSnapshot | null;
  write: (snapshot: SyncSnapshot) => void;
}

type SyncClient = Pick<RealtimeClient, "on" | "onOpen" | "request">;

interface TopicState {
  seen: number;
  applied: number;
  queue: SyncChange[];
  stale: boolean;
  running: boolean;
}

export class SyncEngine {
  private epoch: string | null = null;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private failures = 0;
  private readonly topics = new Map<SyncTopic, TopicState>();
  private readonly handlers = new Map<SyncTopic, Set<SyncHandler>>();

  constructor(
    private readonly client: SyncClient,
    private readonly storage: SyncStorage,
  ) {
    client.onOpen(() => void this.catchUp());
    client.on("sync.changed", (change) => this.receive(change));
  }

  on(topic: SyncTopic, handler: SyncHandler): () => void {
    const set = this.handlers.get(topic) ?? new Set();
    this.handlers.set(topic, set.add(handler));
    return () => set.delete(handler);
  }

  reset(): void {
    this.clearRetry();
    this.failures = 0;
    this.epoch = null;
    this.topics.clear();
  }

  private async catchUp(): Promise<void> {
    this.clearRetry();
    const answer = await this.client
      .request("sync.versions", {})
      .catch(() => null);
    if (!answer) return this.tryLater();
    if (this.epoch === null) this.restore();
    const replaced = this.epoch !== null && answer.epoch !== this.epoch;
    if (replaced) this.topics.clear();
    this.epoch = answer.epoch;
    for (const topic of this.handlers.keys()) {
      const version = answer.versions[topic] ?? 0;
      const state = this.stateOf(topic);
      if (replaced || state.stale || version > state.seen) {
        state.seen = version;
        state.stale = true;
        void this.drain(topic, state);
      }
    }
    this.persist();
  }

  private receive({
    epoch,
    version,
    ...change
  }: ServerEventMap["sync.changed"]): void {
    if (epoch !== this.epoch) {
      this.epoch = epoch;
      this.topics.clear();
      for (const topic of this.handlers.keys()) {
        const state = this.stateOf(topic);
        state.stale = true;
        if (topic === change.topic) state.seen = version;
        void this.drain(topic, state);
      }
      return;
    }
    const state = this.stateOf(change.topic);
    if (version <= state.seen) return;
    if (version === state.seen + 1 && !state.stale) state.queue.push(change);
    else state.stale = true;
    state.seen = version;
    void this.drain(change.topic, state);
  }

  private async drain(topic: SyncTopic, state: TopicState): Promise<void> {
    if (state.running) return;
    state.running = true;
    while (state.stale || state.queue.length > 0) {
      const single = !state.stale && state.queue.length === 1;
      const change = single ? (state.queue[0] ?? null) : null;
      const upTo = state.seen;
      state.queue = [];
      state.stale = false;
      try {
        const handlers = [...(this.handlers.get(topic) ?? [])];
        await Promise.all(handlers.map((handler) => handler(change)));
        state.applied = upTo;
      } catch {
        state.stale = true;
        this.tryLater();
        break;
      }
    }
    state.running = false;
    if (![...this.topics.values()].some(({ stale }) => stale))
      this.failures = 0;
    this.persist();
  }

  private tryLater(): void {
    if (this.retry) return;
    const wait = Math.min(RETRY_MAX_MS, RETRY_START_MS * 2 ** this.failures++);
    this.retry = setTimeout(() => void this.catchUp(), wait);
  }

  private clearRetry(): void {
    if (this.retry) clearTimeout(this.retry);
    this.retry = null;
  }

  private stateOf(topic: SyncTopic): TopicState {
    let state = this.topics.get(topic);
    if (!state) {
      state = {
        seen: 0,
        applied: 0,
        queue: [],
        stale: false,
        running: false,
      };
      this.topics.set(topic, state);
    }
    return state;
  }

  private restore(): void {
    const saved = this.storage.read();
    if (!saved) return;
    this.epoch = saved.epoch;
    for (const topic of this.handlers.keys()) {
      const state = this.stateOf(topic);
      state.seen = state.applied = saved.versions[topic] ?? 0;
    }
  }

  private persist(): void {
    if (this.epoch === null) return;
    const versions: SyncSnapshot["versions"] = {};
    for (const [topic, state] of this.topics) versions[topic] = state.applied;
    this.storage.write({ epoch: this.epoch, versions });
  }
}

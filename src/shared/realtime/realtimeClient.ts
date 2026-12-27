import {
  CLOSE_CODES,
  PROTOCOL_VERSION,
  type ClientPayload,
  type ClientRequestType,
  type ClientResult,
  type HelloResult,
  type ServerError,
  type ServerEventMap,
  type ServerEventType,
} from "./protocol";

const REQUEST_TIMEOUT_MS = 10_000;
const PING_INTERVAL_MS = 30_000;
const PROBE_TIMEOUT_MS = 4_000;
const CONNECT_TIMEOUT_MS = 10_000;
const DEAD_SOCKET = 1006;
const BACKOFF_START_MS = 1_000;
const BACKOFF_MAX_MS = 30_000;

export type RealtimeState = "idle" | "connecting" | "open";

/** A request the server answered with an error, or that got no answer. */
export class RealtimeError extends Error {
  constructor(
    readonly code: ServerError["code"] | "timeout" | "closed",
    message: string,
  ) {
    super(message);
  }
}

export interface RealtimeClientOptions {
  /** the socket url, or null while there is nowhere to connect */
  url: () => string | null;
  /** a valid access token, null when signed out */
  token: () => Promise<string | null>;
  signedIn: () => boolean;
  /** sent with `hello`: what the api records about this desktop */
  device: { platform: string; clientVersion: string };
  createSocket?: (url: string) => WebSocket;
  /** backoff jitter, 0..1 (tests fix it) */
  random?: () => number;
}

interface Pending {
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

type Listener<T> = (payload: T) => void;

/**
 * The desktop's one realtime socket: signs in with `hello`, answers requests by id, delivers server
 * events and comes back after a drop with a fresh token. The server counts the open socket as the
 * user being online, so there is nothing else to send for that.
 */
export class RealtimeClient {
  private socket: WebSocket | null = null;
  private running = false;
  private current: RealtimeState = "idle";
  private counter = 0;
  private attempt = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private connectTimer: ReturnType<typeof setTimeout> | null = null;
  private probing = false;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private readonly pending = new Map<string, Pending>();
  private readonly events = new Map<ServerEventType, Set<Listener<never>>>();
  private readonly stateListeners = new Set<Listener<RealtimeState>>();
  private readonly openListeners = new Set<Listener<HelloResult>>();
  // server clock minus this one, measured at sign-in (half the round trip taken off)
  private serverOffsetMs = 0;
  private bestRoundTripMs = Number.POSITIVE_INFINITY;

  constructor(private readonly options: RealtimeClientOptions) {}

  get state(): RealtimeState {
    return this.current;
  }

  /** A time the server stamped (`serverTime`), on this desktop's clock. */
  localTime(serverTime: number): number {
    return serverTime - this.serverOffsetMs;
  }

  serverNow(): number {
    return Date.now() + this.serverOffsetMs;
  }

  /** Connects, and keeps reconnecting until {@link stop}. */
  start(): void {
    if (this.running) return;
    this.running = true;
    this.attempt = 0;
    void this.connect();
  }

  /** Closes the socket and stops reconnecting. */
  stop(): void {
    this.running = false;
    this.clearRetry();
    this.dropSocket(1000);
    this.setState("idle");
  }

  /** Reconnects now when the socket is down or dead (the network came back, the session changed). */
  nudge(): void {
    if (!this.running) return;
    if (this.current === "open") void this.probe();
    if (this.current !== "idle") return;
    this.clearRetry();
    this.attempt = 0;
    void this.connect();
  }

  on<T extends ServerEventType>(
    event: T,
    listener: Listener<ServerEventMap[T]>,
  ): () => void {
    let set = this.events.get(event);
    if (!set) {
      set = new Set();
      this.events.set(event, set);
    }
    set.add(listener as Listener<never>);
    return () => set.delete(listener as Listener<never>);
  }

  onState(listener: Listener<RealtimeState>): () => void {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  /** Called after every successful sign-in of the socket, the first one and each reconnect. */
  onOpen(listener: Listener<HelloResult>): () => void {
    this.openListeners.add(listener);
    return () => this.openListeners.delete(listener);
  }

  request<T extends Exclude<ClientRequestType, "hello">>(
    type: T,
    payload: ClientPayload<T>,
  ): Promise<ClientResult<T>> {
    if (this.current !== "open") {
      return Promise.reject(new RealtimeError("closed", "socket is not open"));
    }
    return this.send(type, payload);
  }

  private send<T extends ClientRequestType>(
    type: T,
    payload: ClientPayload<T>,
    timeoutMs = REQUEST_TIMEOUT_MS,
  ): Promise<ClientResult<T>> {
    const socket = this.socket;
    if (!socket || socket.readyState !== 1) {
      return Promise.reject(new RealtimeError("closed", "socket is not open"));
    }
    const id = `c${++this.counter}`;
    return new Promise<ClientResult<T>>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new RealtimeError("timeout", `${type} got no answer`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: resolve as (value: unknown) => void,
        reject,
        timer,
      });
      socket.send(JSON.stringify({ v: PROTOCOL_VERSION, id, type, payload }));
    });
  }

  private async connect(): Promise<void> {
    if (!this.running || this.socket) return;
    const url = this.options.url();
    const token = url ? await this.options.token().catch(() => null) : null;
    if (!this.running || this.socket) return;
    if (!url || !token) {
      if (url && this.options.signedIn()) this.scheduleRetry();
      return;
    }

    this.setState("connecting");
    let socket: WebSocket;
    try {
      socket = (this.options.createSocket ?? ((u) => new WebSocket(u)))(url);
    } catch {
      this.scheduleRetry();
      return;
    }
    this.socket = socket;
    this.connectTimer = setTimeout(
      () => this.abandon(socket),
      CONNECT_TIMEOUT_MS,
    );

    socket.onopen = () => {
      if (this.socket !== socket) return;
      this.clearConnectTimer();
      const sentAt = Date.now();
      this.send("hello", {
        token,
        platform: this.options.device.platform,
        clientVersion: this.options.device.clientVersion,
        apiVersion: 2,
      }).then(
        (hello) => {
          if (this.socket !== socket) return;
          this.bestRoundTripMs = Number.POSITIVE_INFINITY;
          this.measure(sentAt, hello?.serverTime);
          this.attempt = 0;
          this.setState("open");
          this.startPing();
          for (const listener of this.openListeners) listener(hello);
        },
        (error: unknown) => {
          if (error instanceof RealtimeError && error.code === "timeout") {
            this.abandon(socket);
          } else if (this.socket === socket) socket.close();
        },
      );
    };
    socket.onmessage = (message) => {
      if (this.socket === socket) this.receive(message.data);
    };
    socket.onclose = (event) => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.clearConnectTimer();
      this.afterClose(event.code);
    };
    socket.onerror = () => {
      // a failed connect also fires `close`, which does the retry
    };
  }

  private receive(data: unknown): void {
    if (typeof data !== "string") return;
    let message: Record<string, unknown>;
    try {
      message = JSON.parse(data) as Record<string, unknown>;
    } catch {
      return;
    }
    if (typeof message.re === "string") {
      const entry = this.pending.get(message.re);
      if (!entry) return;
      this.pending.delete(message.re);
      clearTimeout(entry.timer);
      if (message.ok === true) entry.resolve(message.result);
      else {
        const error = message.error as ServerError | undefined;
        entry.reject(
          new RealtimeError(error?.code ?? "internal", error?.message ?? ""),
        );
      }
      return;
    }
    if (typeof message.event !== "string") return;
    const event = message.event as ServerEventType;
    if (event === "session.expiring") void this.refreshToken();
    for (const listener of this.events.get(event) ?? []) {
      (listener as Listener<unknown>)(message.payload);
    }
  }

  // the access token runs out; a fresh one keeps the socket instead of reconnecting
  private async refreshToken(): Promise<void> {
    const token = await this.options.token().catch(() => null);
    if (!token || this.current !== "open") return;
    await this.send("auth.refresh", { token }).catch(() => {
      // the socket closes by itself with 4004 and reconnects with a fresh token
    });
  }

  private afterClose(code: number): void {
    this.stopPing();
    for (const [id, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(new RealtimeError("closed", `socket closed ${code}`));
      this.pending.delete(id);
    }
    this.setState("idle");
    if (!this.running) return;
    // a new token fixes both: 4003 (bad) and 4004 (expired) come back at once, once
    if (
      (code === CLOSE_CODES.unauthorized ||
        code === CLOSE_CODES.sessionExpired) &&
      this.attempt === 0
    ) {
      this.attempt = 1;
      void this.connect();
      return;
    }
    this.scheduleRetry();
  }

  private scheduleRetry(): void {
    if (!this.running || this.retryTimer) return;
    const base = Math.min(
      BACKOFF_MAX_MS,
      BACKOFF_START_MS * 2 ** Math.min(this.attempt, 6),
    );
    this.attempt += 1;
    const jitter = base * 0.3 * (this.options.random?.() ?? Math.random());
    this.setState("idle");
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      void this.connect();
    }, base + jitter);
  }

  private clearRetry(): void {
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  // a connection that died without a close event shows up as a ping nobody answers
  private startPing(): void {
    this.stopPing();
    this.pingTimer = setInterval(
      () => void this.probe(REQUEST_TIMEOUT_MS),
      PING_INTERVAL_MS,
    );
  }

  private async probe(timeoutMs = PROBE_TIMEOUT_MS): Promise<void> {
    const socket = this.socket;
    if (!socket || this.probing) return;
    this.probing = true;
    try {
      const sentAt = Date.now();
      const { serverTime } = await this.send("ping", {}, timeoutMs);
      if (this.socket === socket) this.measure(sentAt, serverTime);
    } catch (error) {
      if (error instanceof RealtimeError && error.code === "timeout") {
        this.abandon(socket);
      }
    } finally {
      this.probing = false;
    }
  }

  private measure(sentAt: number, serverTime: number | undefined): void {
    const roundTripMs = Date.now() - sentAt;
    if (!Number.isFinite(serverTime)) return;
    const next = serverTime! - (sentAt + roundTripMs / 2);
    const jumped =
      Math.abs(next - this.serverOffsetMs) >
      (roundTripMs + this.bestRoundTripMs) / 2;
    if (roundTripMs > this.bestRoundTripMs && !jumped) return;
    this.bestRoundTripMs = roundTripMs;
    this.serverOffsetMs = next;
  }

  private abandon(socket: WebSocket): void {
    if (this.socket !== socket) return;
    this.dropSocket(1000);
    this.afterClose(DEAD_SOCKET);
  }

  private clearConnectTimer(): void {
    if (this.connectTimer) clearTimeout(this.connectTimer);
    this.connectTimer = null;
  }

  private stopPing(): void {
    if (this.pingTimer) clearInterval(this.pingTimer);
    this.pingTimer = null;
  }

  private dropSocket(code: number): void {
    const socket = this.socket;
    this.socket = null;
    this.clearConnectTimer();
    this.stopPing();
    for (const [id, entry] of this.pending) {
      clearTimeout(entry.timer);
      entry.reject(new RealtimeError("closed", "client stopped"));
      this.pending.delete(id);
    }
    if (socket) {
      socket.onclose = null;
      socket.onmessage = null;
      socket.onopen = null;
      socket.close(code);
    }
  }

  private setState(next: RealtimeState): void {
    if (this.current === next) return;
    this.current = next;
    for (const listener of this.stateListeners) listener(next);
  }
}

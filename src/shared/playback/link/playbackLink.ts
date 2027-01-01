import type {
  ClientPayload,
  ClientRequestType,
  ClientResult,
  PlaybackCommand,
  PlaybackDeclineReason,
  PlaybackDevice,
  PlaybackDeviceKind,
  PlaybackItem,
  PlaybackPosition,
  PlaybackSession,
  PlaybackSound,
  ServerEventMap,
} from "@/shared/realtime/protocol";
import { positionOf, predict } from "./predict";
import { differs, queueParts, signatureOf, type Sent } from "./report";

const COMMAND_TTL_MS = 5_000;
const LATE_MS = 10_000;
const STARTS: PlaybackCommand["type"][] = ["play", "next", "previous", "jump"];
const LOST_SOCKET_MS = 20_000;
const REPORT_GAP_MS = 200;
const RETRY_MS = 3_000;
const TUNE_GAP_MS = 120;
const TUNE_HOLD_MS = 1_500;
const NOTICE_MS = 6_000;

export type LinkRole = "off" | "free" | "output" | "remote";
export type PlayerCommandMessage =
  ServerEventMap["playback.perform"]["command"];

export interface PlayerSnapshot {
  items: PlaybackItem[];
  state: PlaybackPosition;
  volume: number | null;
  sound: PlaybackSound | null;
  settling: boolean;
}

export interface LinkedPlayer {
  snapshot(): PlayerSnapshot | null;
  resumes(): boolean;
  silence(): void;
  mirror(
    session: PlaybackSession,
    items: PlaybackItem[],
    positionMs: number,
    remote: boolean,
  ): void;
  perform(command: PlayerCommandMessage): void;
  prime(): void;
  prepare(
    item: PlaybackItem,
    positionMs: number,
  ): Promise<"ready" | PlaybackDeclineReason>;
  start(
    session: PlaybackSession,
    items: PlaybackItem[],
    positionMs: number,
  ): void;
}

export interface LinkTransport {
  request<T extends Exclude<ClientRequestType, "hello">>(
    type: T,
    payload: ClientPayload<T>,
  ): Promise<ClientResult<T>>;
  on<T extends keyof ServerEventMap>(
    event: T,
    listener: (payload: ServerEventMap[T]) => void,
  ): () => void;
  onOpen(listener: () => void): () => void;
  onClose(listener: () => void): () => void;
  serverNow(): number;
}

export interface LinkSelf {
  kind: PlaybackDeviceKind;
  deviceId: string;
  instanceId: string;
  name?: string;
}

export interface LinkNotice {
  deviceId: string;
  reason: PlaybackDeclineReason;
}

export interface LinkView {
  role: LinkRole;
  self: string | null;
  devices: PlaybackDevice[];
  session: PlaybackSession | null;
  moving: string | null;
  notice: LinkNotice | null;
  more: boolean;
}

type Buffered = () => void;
type Tuning = Extract<PlaybackCommand, { type: "volume" | "sound" }>;

const REPLACED_BY: Partial<
  Record<PlaybackCommand["type"], PlaybackCommand["type"][]>
> = {
  play: ["play", "pause"],
  pause: ["play", "pause"],
  seek: ["seek"],
};

const codeOf = (error: unknown): string => {
  const { code, message } = error as { code?: string; message?: string };
  return code ?? message ?? "";
};

const newer = (next: PlaybackSession, known: PlaybackSession | null) =>
  !known ||
  next.term > known.term ||
  (next.term === known.term && next.version > known.version);

const hasMore = (session: PlaybackSession | null, queue: PlaybackItem[]) =>
  !!session &&
  (!!session.endless ||
    queue.some(
      ({ key }, index) =>
        (index > session.index ||
          (session.repeat === "all" && index !== session.index)) &&
        !session.missing.includes(key),
    ));

export class PlaybackLink {
  private current: LinkView = {
    role: "off",
    self: null,
    devices: [],
    session: null,
    moving: null,
    notice: null,
    more: false,
  };
  private self: LinkSelf | null = null;
  private open = false;
  private suspended = false;
  private discord: boolean | null = null;
  private attached = false;
  private supported = true;
  private epoch = 0;
  private buffer: Buffered[] | null = null;
  private queue: PlaybackItem[] = [];
  private queueVersion = 0;
  private shown: PlaybackSession | null = null;
  private shownQueue: PlaybackItem[] = [];
  private term = 0;
  private claiming = false;
  private busy = false;
  private sent: Sent | null = null;
  private told: number | null = null;
  private toldSound = "";
  private pushing = false;
  private dirty = false;
  private forced = false;
  private preparing: number | null = null;
  private asked: string | null = null;
  private late: { command: PlaybackCommand; at: number }[] = [];
  private readonly tunings = new Map<Tuning["type"], Tuning>();
  private reported: PlaybackDevice[] = [];
  private held: {
    deviceId: string;
    volume?: number;
    sound?: PlaybackSound;
  } | null = null;
  private heldTimer: ReturnType<typeof setTimeout> | undefined;
  private tuneTimer: ReturnType<typeof setTimeout> | undefined;
  private commandTimer: ReturnType<typeof setTimeout> | undefined;
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private lostTimer: ReturnType<typeof setTimeout> | undefined;
  private retryTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly listeners = new Set<() => void>();

  constructor(
    private readonly transport: LinkTransport,
    private readonly player: LinkedPlayer,
  ) {
    transport.onOpen(() => {
      this.open = true;
      this.supported = true;
      void this.attach();
    });
    transport.onClose(() => this.closed());
    transport.on("playback.queue", (payload) =>
      this.receive(() => {
        if (payload.queueVersion < this.queueVersion) return;
        this.queueVersion = payload.queueVersion;
        this.queue = payload.queue;
        this.show({});
      }),
    );
    transport.on("playback.changed", ({ session }) =>
      this.receive(() => this.accept(session)),
    );
    transport.on("playback.devices", ({ devices }) =>
      this.receive(() => this.report(devices)),
    );
    transport.on("playback.perform", (payload) =>
      this.receive(() => this.perform(payload)),
    );
    transport.on("playback.prepare", ({ session, queue, term }) =>
      this.receive(() => {
        if (newer(session, this.current.session)) {
          this.queue = queue;
          this.queueVersion = session.queueVersion;
          this.accept(session);
        }
        void this.prepare(term);
      }),
    );
    transport.on("playback.declined", (notice) =>
      this.receive(() => {
        if (notice.reason !== "unavailable") this.warn(notice);
        this.asked = null;
        this.show({ moving: null });
      }),
    );
  }

  isMissing(trackId: string): boolean {
    const missing = this.current.session?.missing;
    return (
      this.remote &&
      !!missing?.length &&
      this.queue.some(
        ({ key, track }) => track.id === trackId && missing.includes(key),
      )
    );
  }

  get view(): LinkView {
    return this.current;
  }

  get remote(): boolean {
    return this.current.role === "remote";
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  start(self: LinkSelf): void {
    this.self = self;
    this.show({ self: self.deviceId });
    if (this.open) void this.attach();
  }

  suspend(suspended: boolean): void {
    if (this.suspended === suspended) return;
    this.suspended = suspended;
    if (!suspended) {
      if (this.open) void this.attach();
      return;
    }
    this.forget();
    void this.transport.request("playback.detach", {}).catch(() => {});
  }

  quit(): void {
    if (this.open && !this.suspended)
      void this.transport.request("playback.detach", {}).catch(() => {});
  }

  reset(): void {
    this.forget();
    this.term = 0;
  }

  get sound(): PlaybackSound | null {
    const id = this.current.session?.output.deviceId;
    return (
      this.current.devices.find(({ deviceId }) => deviceId === id)?.sound ??
      null
    );
  }

  positionMs(): number {
    return this.shown
      ? positionOf(this.shown, this.shownQueue, this.transport.serverNow())
      : 0;
  }

  get waiting(): boolean {
    return !!this.shown?.playing && !!this.shown.waiting;
  }

  get rate(): number {
    return this.shown?.rate ?? 1;
  }

  changed(): void {
    if (!this.open || this.buffer || this.busy) return;
    const { role } = this.current;
    if (role === "output") void this.push();
    else if (role === "free" && this.player.snapshot()?.state.playing)
      this.take();
  }

  command(command: PlaybackCommand): void {
    if (!this.remote || !this.shown) return;
    if (command.type === "volume" || command.type === "sound")
      return this.tune(command);
    if (command.type === "jump" && this.onPhone())
      return this.expect(
        this.transport.request("playback.command", { command }),
      );
    const next = predict(
      this.shown,
      this.shownQueue,
      command,
      this.transport.serverNow(),
    );
    this.shown = next.session;
    this.shownQueue = next.queue;
    this.mirror();
    if (this.open && !this.buffer)
      return this.expect(
        this.transport.request("playback.command", { command }),
        STARTS.includes(command.type) && next.session.playing
          ? { items: next.queue, state: next.session }
          : undefined,
      );
    const replaced = REPLACED_BY[command.type] ?? [];
    this.late = [
      ...this.late.filter((late) => !replaced.includes(late.command.type)),
      { command, at: Date.now() },
    ];
  }

  load({ items, state }: Pick<PlayerSnapshot, "items" | "state">): void {
    if (!this.remote || !this.shown) return;
    this.shown = {
      ...this.shown,
      ...state,
      waiting: state.playing,
      rate: this.shown.rate,
      serverTime: this.transport.serverNow(),
    };
    this.shownQueue = items;
    this.expect(
      (async () => {
        for (const part of queueParts(items, state))
          await this.transport.request("playback.load", part);
      })(),
      state.playing ? { items, state } : undefined,
    );
  }

  async transfer(deviceId: string): Promise<void> {
    const own = deviceId === this.current.self;
    if (!this.current.session || (own && this.current.role === "output")) {
      if (own && this.current.session?.pending) await this.ask(deviceId);
      return;
    }
    if (own) this.player.prime();
    const term = await this.ask(deviceId);
    if (own && term !== null) await this.prepare(term);
  }

  private async ask(deviceId: string): Promise<number | null> {
    const output = this.current.session?.output;
    this.asked = output?.deviceId === deviceId ? null : deviceId;
    this.show({ moving: this.asked, notice: null });
    try {
      const { term } = await this.transport.request("playback.transfer", {
        deviceId,
      });
      return term;
    } catch {
      this.asked = null;
      this.warn({ deviceId, reason: "failed" });
      this.show({ moving: null });
      return null;
    }
  }

  showsDiscord(active: boolean): void {
    if (this.discord === active) return;
    this.discord = active;
    this.tellDiscord();
  }

  private tellDiscord(): void {
    if (this.discord === null || !this.attached || !this.open) return;
    void this.transport
      .request("playback.discord", { active: this.discord })
      .catch(() => {});
  }

  private async attach(): Promise<void> {
    const { self } = this;
    if (!self || this.suspended || !this.supported) return;
    const epoch = ++this.epoch;
    let known = false;
    clearTimeout(this.retryTimer);
    this.buffer = [];
    const { volume = null, sound = null } = this.player.snapshot() ?? {};
    try {
      const { session, queue, devices } = await this.transport.request(
        "playback.attach",
        {
          ...self,
          volume: volume ?? undefined,
          sound: sound ?? undefined,
        },
      );
      if (epoch !== this.epoch) return;
      clearTimeout(this.lostTimer);
      this.queue = queue;
      this.queueVersion = session?.queueVersion ?? 0;
      this.claiming = false;
      this.sent = null;
      this.told = volume;
      this.toldSound = JSON.stringify(sound);
      this.report(devices);
      this.show({ session });
      this.settle(true);
      known = true;
      this.attached = true;
      this.tellDiscord();
    } catch (error) {
      if (epoch !== this.epoch) return;
      if (codeOf(error) === "unknown_type") this.supported = false;
      else if (this.open)
        this.retryTimer = setTimeout(() => void this.attach(), RETRY_MS);
    }
    const waiting = this.buffer ?? [];
    this.buffer = null;
    for (const run of waiting) run();
    this.changed();
    if (known) this.catchUp();
  }

  private catchUp(): void {
    if (!this.open || this.buffer) return;
    const { late } = this;
    this.late = [];
    for (const { command, at } of late)
      if (Date.now() - at < LATE_MS) this.command(command);
  }

  private receive(run: Buffered): void {
    if (this.suspended) return;
    if (this.buffer) this.buffer.push(run);
    else run();
  }

  private accept(session: PlaybackSession): void {
    const before = this.current.session;
    if (!newer(session, before)) return;
    clearTimeout(this.commandTimer);
    this.show({ session });
    if (this.asked && !session.pending) {
      const moved = session.output.deviceId === this.asked;
      if (!moved && before?.pending)
        this.warn({ deviceId: this.asked, reason: "failed" });
      if (moved || before?.pending) this.asked = null;
    }
    this.show({ moving: session.pending?.deferred ? null : this.asked });
    if (this.preparing !== session.term) this.settle(false);
  }

  private settle(fresh: boolean): void {
    const { session, role } = this.current;
    const playing =
      role !== "remote" && !!this.player.snapshot()?.state.playing;
    if (!session) {
      if (role === "remote") this.mirror(false);
      this.show({ role: "free" });
      if (playing) this.take();
      return;
    }
    if (session.output.instanceId === this.self?.instanceId) {
      const known = this.term === session.term;
      this.term = session.term;
      if (!known && !playing && !this.holds(session)) this.adopt(false);
      this.show({ role: "output" });
      if (session.playing !== playing) void this.push(true);
      else if (fresh || !known) void this.push();
      return;
    }
    if (this.claiming) return;
    const active = session.output.online || session.playing;
    if (fresh && playing && !session.playing) return this.take();
    if (active) this.show({ role: "remote" });
    if (playing || role === "output") this.player.silence();
    if (active) {
      this.adopt(true);
    } else if (role === "remote" || role === "output") {
      this.adopt(false);
      this.show({ role: "free" });
    } else {
      if (fresh && this.player.resumes()) this.adopt(false);
      this.show({ role: "free" });
    }
  }

  private holds(session: PlaybackSession): boolean {
    const own = this.player.snapshot();
    const playing = this.queue[session.index]?.track.id;
    return (
      !!own && !!playing && own.items[own.state.index]?.track.id === playing
    );
  }

  private adopt(remote: boolean): void {
    const { session } = this.current;
    this.shown = session && {
      ...session,
      rate: this.held?.sound?.rate ?? session.rate,
    };
    this.shownQueue = this.queue;
    this.mirror(remote);
  }

  private mirror(remote = this.remote): void {
    if (!this.shown || !this.shownQueue[this.shown.index]) return;
    this.player.mirror(
      remote ? this.shown : { ...this.shown, playing: false },
      this.shownQueue,
      this.positionMs(),
      remote,
    );
  }

  private take(): void {
    this.claiming = true;
    this.sent = null;
    this.show({ role: "output" });
    void this.push();
  }

  private async push(force = false): Promise<void> {
    this.forced ||= force;
    this.dirty = true;
    if (this.pushing) return;
    this.pushing = true;
    try {
      while (this.dirty && this.open && this.current.role === "output") {
        this.dirty = false;
        if (await this.flush())
          await new Promise((resolve) => setTimeout(resolve, REPORT_GAP_MS));
      }
    } catch (error) {
      if (codeOf(error) === "conflict" || codeOf(error) === "forbidden")
        void this.attach();
      else if (this.open)
        this.retryTimer = setTimeout(() => this.changed(), RETRY_MS);
    } finally {
      this.pushing = false;
    }
  }

  private async flush(): Promise<boolean> {
    const taken = this.player.snapshot();
    const snapshot = taken ?? (this.sent && this.ended(this.sent));
    if (!snapshot) return false;
    const { items, state, volume, sound, settling } = snapshot;
    const at = this.transport.serverNow();
    const signature = taken ? signatureOf(items) : this.sent!.signature;
    const next: Sent = { signature, items, state, volume, sound, settling, at };
    const { sent } = this;
    const louder = volume !== null && volume !== this.told;
    const soundNow = JSON.stringify(sound);
    const tuned = sound !== null && soundNow !== this.toldSound;
    const { forced } = this;
    this.forced = false;
    if (this.claiming || sent?.signature !== signature) {
      const term = this.claiming ? null : this.term;
      let result: Partial<ClientResult<"playback.report">> = {};
      for (const part of queueParts(items, state))
        result = await this.transport.request("playback.queue", {
          term,
          ...part,
        });
      if (this.claiming && result.term !== undefined) this.term = result.term;
      this.claiming = false;
      this.dirty ||= louder || tuned;
      if (this.superseded()) this.settle(false);
    } else if (forced || louder || tuned || differs(sent, next)) {
      await this.transport.request("playback.report", {
        term: this.term,
        trackId: items[state.index]!.track.id,
        state,
        ...(louder ? { volume } : {}),
        ...(tuned ? { sound } : {}),
      });
      this.told = volume;
      this.toldSound = soundNow;
    } else return false;
    this.sent = next;
    return true;
  }

  private superseded(): boolean {
    return (this.current.session?.term ?? 0) > this.term;
  }

  private ended(sent: Sent): PlayerSnapshot {
    const durationMs = sent.items[sent.state.index]?.track.durationMs ?? 0;
    return {
      ...sent,
      settling: false,
      state: {
        ...sent.state,
        playing: false,
        positionMs: sent.state.playing ? durationMs : sent.state.positionMs,
      },
    };
  }

  private perform({
    term,
    sentAt,
    command,
  }: ServerEventMap["playback.perform"]): void {
    if (this.current.role !== "output" || term !== this.term) return;
    if (this.transport.serverNow() - sentAt > COMMAND_TTL_MS) return;
    try {
      this.act(() => this.player.perform(command));
    } finally {
      void this.push(true);
    }
  }

  private act(run: () => void): void {
    this.busy = true;
    try {
      run();
    } finally {
      this.busy = false;
    }
  }

  private async prepare(term: number): Promise<void> {
    if (!this.self) return;
    const { deviceId } = this.self;
    this.preparing = term;
    this.show({ moving: deviceId });
    const live = () => this.preparing === term && this.open && !this.suspended;
    let outcome: "ready" | PlaybackDeclineReason = "failed";
    for (let item = this.playingItem(); item && live();) {
      outcome = await this.player
        .prepare(item, this.livePosition())
        .catch(() => "failed" as const);
      const now = this.playingItem();
      if (now?.key === item.key && now.track.id === item.track.id) break;
      item = now;
    }
    if (!live()) return;
    if (outcome !== "ready") {
      this.preparing = null;
      this.asked = null;
      this.show({ moving: null });
      if (outcome !== "unavailable") this.warn({ deviceId, reason: outcome });
      await this.transport
        .request("playback.decline", { term, reason: outcome })
        .catch(() => {});
      return;
    }
    try {
      const { version } = await this.transport.request("playback.claim", {
        term,
      });
      const session = this.current.session!;
      const positionMs = this.livePosition();
      this.preparing = null;
      this.asked = null;
      if (session.term > term) {
        this.show({ moving: null });
        return this.settle(false);
      }
      this.term = term;
      this.claiming = false;
      this.sent = null;
      const own: PlaybackSession = {
        ...session,
        term,
        version: Math.max(version, session.version),
        positionMs,
        serverTime: this.transport.serverNow(),
        output: {
          deviceId,
          instanceId: this.self.instanceId,
          online: true,
        },
        pending: null,
      };
      this.show({ role: "output", session: own, moving: null, notice: null });
      this.act(() => this.player.start(own, this.queue, positionMs));
      void this.push(true);
    } catch {
      if (this.preparing === term) this.preparing = null;
      this.asked = null;
      this.show({ moving: null });
      if (this.open) void this.attach();
    }
  }

  private playingItem(): PlaybackItem | undefined {
    const { session } = this.current;
    return session ? this.queue[session.index] : undefined;
  }

  private livePosition(): number {
    const { session } = this.current;
    return session
      ? positionOf(session, this.queue, this.transport.serverNow())
      : 0;
  }

  private onPhone(): boolean {
    const id = this.shown?.output.deviceId;
    return this.current.devices.some(
      ({ deviceId, kind }) => deviceId === id && kind !== "desktop",
    );
  }

  private report(devices: PlaybackDevice[]): void {
    this.reported = devices;
    const { held } = this;
    this.show({
      devices: held
        ? devices.map((device) =>
            device.deviceId === held.deviceId ? { ...device, ...held } : device,
          )
        : devices,
    });
  }

  private letGo(): void {
    clearTimeout(this.heldTimer);
    this.held = null;
  }

  private tune(command: Tuning): void {
    const deviceId = this.current.session?.output.deviceId;
    if (!deviceId) return;
    const before = this.held?.deviceId === deviceId ? this.held : { deviceId };
    this.letGo();
    this.held =
      command.type === "volume"
        ? { ...before, volume: command.volume }
        : { ...before, sound: command.sound };
    this.heldTimer = setTimeout(() => {
      this.letGo();
      this.report(this.reported);
      this.pace(this.current.session?.rate);
    }, TUNE_HOLD_MS);
    this.report(this.reported);
    this.pace(this.held.sound?.rate);
    this.tunings.set(command.type, command);
    if (this.tuneTimer) return;
    const send = () => {
      this.tuneTimer = undefined;
      if (!this.tunings.size || !this.remote) return this.tunings.clear();
      const commands = [...this.tunings.values()];
      this.tunings.clear();
      this.tuneTimer = setTimeout(send, TUNE_GAP_MS);
      this.expect(
        Promise.all(
          commands.map((next) =>
            this.transport.request("playback.command", { command: next }),
          ),
        ),
      );
    };
    send();
  }

  private pace(rate: number | undefined): void {
    if (
      !this.remote ||
      !this.shown ||
      rate === undefined ||
      rate === this.shown.rate
    )
      return;
    this.shown = {
      ...this.shown,
      positionMs: this.positionMs(),
      serverTime: this.transport.serverNow(),
      rate,
    };
    this.mirror();
  }

  private expect(
    work: Promise<unknown>,
    wanted?: Pick<PlayerSnapshot, "items" | "state">,
  ): void {
    clearTimeout(this.commandTimer);
    const { session } = this.current;
    const fail = () => {
      clearTimeout(this.commandTimer);
      if (!this.remote || !session || this.current.session !== session) return;
      if (wanted && this.open && !this.buffer) return this.takeOver(wanted);
      this.warn({ deviceId: session.output.deviceId, reason: "failed" });
      this.adopt(true);
      if (this.open) void this.attach();
    };
    this.commandTimer = setTimeout(fail, COMMAND_TTL_MS);
    work.catch(fail);
  }

  private takeOver({
    items,
    state,
  }: Pick<PlayerSnapshot, "items" | "state">): void {
    const session = this.current.session!;
    this.claiming = true;
    this.sent = null;
    this.show({ role: "output", moving: null });
    this.act(() =>
      this.player.start(
        { ...session, ...state, playing: true },
        items,
        state.positionMs,
      ),
    );
    void this.push();
  }

  private closed(): void {
    this.open = false;
    this.attached = false;
    this.epoch += 1;
    this.buffer = null;
    this.preparing = null;
    this.asked = null;
    clearTimeout(this.retryTimer);
    clearTimeout(this.lostTimer);
    this.show({ moving: null });
    this.lostTimer = setTimeout(() => {
      const { role } = this.current;
      if (role === "remote") this.mirror(false);
      this.letGo();
      this.report([]);
      this.show({ role: role === "output" ? role : "free" });
    }, LOST_SOCKET_MS);
  }

  private forget(): void {
    this.epoch += 1;
    this.attached = false;
    this.buffer = null;
    if (this.remote) this.mirror(false);
    for (const timer of [
      this.retryTimer,
      this.lostTimer,
      this.commandTimer,
      this.noticeTimer,
      this.tuneTimer,
    ])
      clearTimeout(timer);
    this.tuneTimer = undefined;
    this.tunings.clear();
    this.late = [];
    this.letGo();
    this.reported = [];
    this.preparing = null;
    this.asked = null;
    this.claiming = false;
    this.sent = null;
    this.queue = [];
    this.queueVersion = 0;
    this.forced = false;
    this.shown = null;
    this.shownQueue = [];
    this.show({
      role: "off",
      devices: [],
      session: null,
      moving: null,
      notice: null,
    });
  }

  private warn(notice: LinkNotice): void {
    clearTimeout(this.noticeTimer);
    this.show({ notice });
    this.noticeTimer = setTimeout(() => this.show({ notice: null }), NOTICE_MS);
  }

  private show(patch: Partial<LinkView>): void {
    const next = { ...this.current, ...patch };
    this.current = { ...next, more: hasMore(next.session, this.queue) };
    for (const listener of this.listeners) listener();
  }
}

import { existsSync } from "node:fs";
import type {
  MprisAction,
  MprisRepeatMode,
  MprisStatePayload,
  MprisTrackInfo,
} from "../src/features/mpris/contracts";
import { onTrusted } from "./ipc-guard.js";

type DbusModule = typeof import("dbus-next");

export type MprisDbusLoader = () => Promise<DbusModule>;

export interface MprisWindow {
  isDestroyed(): boolean;
  isMinimized?(): boolean;
  restore?(): void;
  show(): void;
  focus(): void;
  webContents: {
    send(channel: string, ...args: unknown[]): void;
  };
}

export interface MprisLogger {
  warn(...args: unknown[]): void;
}

export interface MprisManagerOptions {
  getMainWindow: () => MprisWindow | null;
  quit?: () => void;
  appName?: string;
  desktopEntry?: string;
  processId?: number;
  now?: () => number;
  loadDbus?: MprisDbusLoader;
  logger?: MprisLogger;
}

interface MprisBusLike {
  requestName(name: string, flags?: number): Promise<number>;
  releaseName?(name: string): Promise<number>;
  export(path: string, iface: unknown): void;
  unexport?(path: string, iface?: unknown): void;
  disconnect(): void;
  on?(event: string, listener: (...args: unknown[]) => void): unknown;
  removeListener?(
    event: string,
    listener: (...args: unknown[]) => void,
  ): unknown;
}

interface MprisDbusVariant {
  signature: string;
  value: unknown;
}

interface MetadataEntry {
  signature: string;
  value: unknown;
}

type Metadata = Record<string, MetadataEntry>;

interface ParsedTrack extends MprisTrackInfo {
  album?: string;
  coverUrl?: string;
  durationMs?: number;
}

interface ParsedState {
  status: MprisStatePayload["status"];
  track: ParsedTrack | null;
  positionMs: number;
  durationMs: number;
  volume: number;
  playbackRate?: number;
  shuffle?: boolean;
  repeat?: MprisRepeatMode;
}

interface CanFlags {
  CanGoNext: boolean;
  CanGoPrevious: boolean;
  CanPlay: boolean;
  CanPause: boolean;
  CanSeek: boolean;
}

const MPRIS_PATH = "/org/mpris/MediaPlayer2";
const NO_TRACK = "/org/mpris/MediaPlayer2/TrackList/NoTrack";
const TRACK_PATH_PREFIX = "/org/liner/track/";
const SEEK_THRESHOLD_US = 1_000_000;
const VOLUME_EPSILON = 1e-4;
const MAX_PENDING_VOLUMES = 64;
const MAX_STALE_VOLUMES = 1024;
const MPRIS_RATE = 1;
const DEFAULT_APP_NAME = "Liner";
const DEFAULT_DESKTOP_ENTRY = "liner";
const STATUS_VALUES: readonly MprisStatePayload["status"][] = [
  "playing",
  "paused",
  "loading",
  "buffering",
  "idle",
  "error",
];
const REPEAT_VALUES: readonly MprisRepeatMode[] = ["off", "all", "one"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "bigint") {
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
  }
  return null;
}

function normalizeVolume(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function loopStatusFromRepeat(repeat: MprisRepeatMode): string {
  if (repeat === "one") return "Track";
  if (repeat === "all") return "Playlist";
  return "None";
}

function repeatFromLoopStatus(value: unknown): MprisRepeatMode | null {
  if (value === "Track") return "one";
  if (value === "Playlist") return "all";
  if (value === "None") return "off";
  return null;
}

function mapPlaybackStatus(
  status: MprisStatePayload["status"],
): "Playing" | "Paused" | "Stopped" {
  if (status === "playing" || status === "loading") return "Playing";
  if (status === "paused") return "Paused";
  return "Stopped";
}

function trackPathFor(trackId: string): string {
  const safe = trackId.replace(/[^A-Za-z0-9_]/g, "_") || "unknown";
  return `${TRACK_PATH_PREFIX}${safe}`;
}

function isSupportedArtUrl(url: string): boolean {
  return /^(https?:|file:)/i.test(url);
}

function buildMetadata(
  track: ParsedTrack | null,
  durationUs: number,
): Metadata {
  if (!track) {
    return {
      "mpris:trackid": { signature: "o", value: NO_TRACK },
    };
  }

  const metadata: Metadata = {
    "mpris:trackid": { signature: "o", value: trackPathFor(track.id) },
    "xesam:title": { signature: "s", value: track.title },
    "xesam:artist": {
      signature: "as",
      value: track.artist ? [track.artist] : [],
    },
  };
  if (track.album) {
    metadata["xesam:album"] = { signature: "s", value: track.album };
  }
  if (track.coverUrl && isSupportedArtUrl(track.coverUrl)) {
    metadata["mpris:artUrl"] = { signature: "s", value: track.coverUrl };
  }
  if (durationUs > 0) {
    metadata["mpris:length"] = { signature: "x", value: durationUs };
  }
  return metadata;
}

function metadataFingerprint(metadata: Metadata): string {
  return JSON.stringify(
    Object.keys(metadata)
      .sort()
      .map((key) => [key, metadata[key].signature, metadata[key].value]),
  );
}

function clampPositionUs(positionUs: number, durationUs: number): number {
  const nonNegative = Math.max(0, Math.trunc(positionUs));
  if (durationUs > 0) return Math.min(durationUs, nonNegative);
  return nonNegative;
}

function parseState(raw: unknown): ParsedState | null {
  if (!isRecord(raw)) return null;

  const status = raw.status;
  if (
    typeof status !== "string" ||
    !STATUS_VALUES.includes(status as MprisStatePayload["status"])
  ) {
    return null;
  }
  if (
    !isFiniteNumber(raw.positionMs) ||
    !isFiniteNumber(raw.durationMs) ||
    raw.durationMs < 0 ||
    !isFiniteNumber(raw.volume)
  ) {
    return null;
  }

  let track: ParsedTrack | null = null;
  if (raw.track !== null) {
    if (!isRecord(raw.track)) return null;
    const { id, title, artist, album, coverUrl, durationMs } = raw.track;
    if (
      typeof id !== "string" ||
      !id ||
      typeof title !== "string" ||
      typeof artist !== "string"
    ) {
      return null;
    }
    if (album !== undefined && album !== null && typeof album !== "string") {
      return null;
    }
    if (
      coverUrl !== undefined &&
      coverUrl !== null &&
      typeof coverUrl !== "string"
    ) {
      return null;
    }
    if (
      durationMs !== undefined &&
      durationMs !== null &&
      (!isFiniteNumber(durationMs) || durationMs < 0)
    ) {
      return null;
    }
    track = {
      id,
      title,
      artist,
      album: typeof album === "string" && album ? album : undefined,
      coverUrl: typeof coverUrl === "string" && coverUrl ? coverUrl : undefined,
      durationMs: isFiniteNumber(durationMs) ? durationMs : undefined,
    };
  }

  if (
    raw.playbackRate !== undefined &&
    (!isFiniteNumber(raw.playbackRate) || raw.playbackRate <= 0)
  ) {
    return null;
  }
  if (raw.shuffle !== undefined && typeof raw.shuffle !== "boolean") {
    return null;
  }
  if (
    raw.repeat !== undefined &&
    (typeof raw.repeat !== "string" ||
      !REPEAT_VALUES.includes(raw.repeat as MprisRepeatMode))
  ) {
    return null;
  }

  return {
    status: status as MprisStatePayload["status"],
    track,
    positionMs: Math.max(0, raw.positionMs),
    durationMs: raw.durationMs,
    volume: raw.volume,
    playbackRate: isFiniteNumber(raw.playbackRate)
      ? raw.playbackRate
      : undefined,
    shuffle: typeof raw.shuffle === "boolean" ? raw.shuffle : undefined,
    repeat:
      typeof raw.repeat === "string"
        ? (raw.repeat as MprisRepeatMode)
        : undefined,
  };
}

async function defaultLoadDbus(): Promise<DbusModule> {
  const mod = await import("dbus-next");
  const record = mod as unknown as { default?: DbusModule };
  return record.default ?? (mod as unknown as DbusModule);
}

// dbus-next prefers its optional usocket addon for unix: addresses, but that
// addon is incompatible with current electron/node. unix:socket= uses net's
// built-in socket support instead.
function preferNetSocketAddress(address: string): string {
  return address
    .split(";")
    .map((entry) => {
      const separator = entry.indexOf(":");
      if (separator === -1) return entry;
      if (entry.slice(0, separator).toLowerCase() !== "unix") return entry;
      const params = entry
        .slice(separator + 1)
        .split(",")
        .map((param) => {
          const eq = param.indexOf("=");
          if (eq === -1) return param;
          const key = param.slice(0, eq);
          const value = param.slice(eq + 1);
          if (key === "path") return `socket=${value}`;
          if (key === "abstract") return `socket=\u0000${value}`;
          return param;
        });
      return `unix:${params.join(",")}`;
    })
    .join(";");
}

function sessionBusAddress(): string | undefined {
  const configured = process.env.DBUS_SESSION_BUS_ADDRESS;
  if (configured) return preferNetSocketAddress(configured);
  const candidates = [
    process.env.XDG_RUNTIME_DIR ? `${process.env.XDG_RUNTIME_DIR}/bus` : null,
    typeof process.getuid === "function"
      ? `/run/user/${process.getuid()}/bus`
      : null,
  ];
  const socketPath = candidates.find((path) => path && existsSync(path));
  return socketPath ? `unix:socket=${socketPath}` : undefined;
}

function ignoreRejection(value: unknown): void {
  if (value && typeof (value as PromiseLike<unknown>).then === "function") {
    void Promise.resolve(value).catch(() => undefined);
  }
}

export class MprisManager {
  private readonly getMainWindow: () => MprisWindow | null;
  private readonly quit: (() => void) | undefined;
  private readonly identity: string;
  private readonly desktopEntry: string;
  private readonly processId: number;
  private readonly now: () => number;
  private readonly loadDbus: MprisDbusLoader;
  private readonly logger: MprisLogger;

  private bus: MprisBusLike | null = null;
  private serviceName: string | null = null;
  private errorListener: ((...args: unknown[]) => void) | null = null;
  private dbusModule: DbusModule | null = null;
  private emitChanged: ((changed: Record<string, unknown>) => void) | null =
    null;
  private emitSeeked: ((positionUs: number) => void) | null = null;
  private starting: Promise<void> | null = null;
  private disposed = false;
  private pendingVolumes: number[] = [];
  private staleVolumes: number[] = [];

  private playbackStatus: "Playing" | "Paused" | "Stopped" = "Stopped";
  private advancing = false;
  private positionUs = 0;
  private positionAtMs = 0;
  private durationUs = 0;
  private trackId: string | null = null;
  private metadata: Metadata = buildMetadata(null, 0);
  private metadataFingerprint = metadataFingerprint(this.metadata);
  private volume = 1;
  private shuffle = false;
  private repeat: MprisRepeatMode = "off";
  private loopStatus = "None";
  private interpolationRate = 1;

  constructor(options: MprisManagerOptions) {
    this.getMainWindow = options.getMainWindow;
    this.quit = options.quit;
    this.identity = options.appName || DEFAULT_APP_NAME;
    this.desktopEntry = options.desktopEntry || DEFAULT_DESKTOP_ENTRY;
    this.processId = options.processId ?? process.pid;
    this.now = options.now ?? (() => Date.now());
    this.loadDbus = options.loadDbus ?? defaultLoadDbus;
    this.logger = options.logger ?? console;
    this.registerIpcHandlers();
  }

  private registerIpcHandlers(): void {
    onTrusted("mpris:update-state", (_event, state: unknown) => {
      this.updateState(state);
    });
  }

  public start(): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.starting) return this.starting;
    this.starting = this.connect();
    return this.starting;
  }

  private async connect(): Promise<void> {
    let bus: MprisBusLike | null = null;
    let serviceName: string | null = null;
    let onError: ((...args: unknown[]) => void) | null = null;

    try {
      const dbus = await this.loadDbus();
      if (this.disposed) return;

      bus = dbus.sessionBus({
        busAddress: sessionBusAddress(),
      }) as unknown as MprisBusLike;
      onError = (...args: unknown[]) => {
        if (!this.disposed) this.warn("D-Bus error:", args[0]);
      };
      bus.on?.("error", onError);

      const baseName = `org.mpris.MediaPlayer2.${this.desktopEntry}`;
      const flags = dbus.NameFlag?.DO_NOT_QUEUE ?? 4;
      const primaryOwner = dbus.RequestNameReply?.PRIMARY_OWNER ?? 1;
      const alreadyOwner = dbus.RequestNameReply?.ALREADY_OWNER ?? 4;
      let reply = await bus.requestName(baseName, flags);
      if (reply === primaryOwner || reply === alreadyOwner) {
        serviceName = baseName;
      } else {
        const fallback = `${baseName}.instance${this.processId}`;
        reply = await bus.requestName(fallback, flags);
        if (reply !== primaryOwner && reply !== alreadyOwner) {
          throw new Error(`could not own ${baseName} or ${fallback}`);
        }
        serviceName = fallback;
      }

      if (this.disposed) {
        this.closeConnection(bus, serviceName, onError);
        return;
      }

      const getManager = () => this;
      const { Interface, ACCESS_READ, ACCESS_READWRITE } = dbus.interface;

      class MediaPlayer2Interface extends dbus.interface.Interface {
        constructor() {
          super("org.mpris.MediaPlayer2");
        }

        get Identity(): string {
          return getManager().identity;
        }

        get DesktopEntry(): string {
          return getManager().desktopEntry;
        }

        get CanQuit(): boolean {
          return true;
        }

        get CanRaise(): boolean {
          return true;
        }

        get HasTrackList(): boolean {
          return false;
        }

        get SupportedUriSchemes(): string[] {
          return [];
        }

        get SupportedMimeTypes(): string[] {
          return [];
        }

        Raise(): void {
          getManager().raiseMainWindow();
        }

        Quit(): void {
          getManager().quitApplication();
        }
      }

      MediaPlayer2Interface.configureMembers({
        properties: {
          Identity: { signature: "s", access: ACCESS_READ },
          DesktopEntry: { signature: "s", access: ACCESS_READ },
          CanQuit: { signature: "b", access: ACCESS_READ },
          CanRaise: { signature: "b", access: ACCESS_READ },
          HasTrackList: { signature: "b", access: ACCESS_READ },
          SupportedUriSchemes: { signature: "as", access: ACCESS_READ },
          SupportedMimeTypes: { signature: "as", access: ACCESS_READ },
        },
        methods: {
          Raise: { inSignature: "", outSignature: "" },
          Quit: { inSignature: "", outSignature: "" },
        },
      });

      class MediaPlayer2PlayerInterface extends dbus.interface.Interface {
        constructor() {
          super("org.mpris.MediaPlayer2.Player");
        }

        get PlaybackStatus(): string {
          return getManager().playbackStatus;
        }

        get LoopStatus(): string {
          return getManager().loopStatus;
        }

        set LoopStatus(value: string) {
          getManager().setMprisLoopStatus(value);
        }

        get Rate(): number {
          return MPRIS_RATE;
        }

        set Rate(_value: number) {
          // playback speed is not exposed through MPRIS; keep the advertised
          // rate at 1.0 even when the in-app speed differs
        }

        get Shuffle(): boolean {
          return getManager().shuffle;
        }

        set Shuffle(value: boolean) {
          getManager().setMprisShuffle(value);
        }

        get Metadata(): Record<string, MprisDbusVariant> {
          return getManager().dbusMetadata();
        }

        get Volume(): number {
          return getManager().volume;
        }

        set Volume(value: number) {
          getManager().setMprisVolume(value);
        }

        get Position(): number {
          return Math.trunc(getManager().getPositionUs());
        }

        get MinimumRate(): number {
          return MPRIS_RATE;
        }

        get MaximumRate(): number {
          return MPRIS_RATE;
        }

        get CanGoNext(): boolean {
          return getManager().canFlags().CanGoNext;
        }

        get CanGoPrevious(): boolean {
          return getManager().canFlags().CanGoPrevious;
        }

        get CanPlay(): boolean {
          return getManager().canFlags().CanPlay;
        }

        get CanPause(): boolean {
          return getManager().canFlags().CanPause;
        }

        get CanSeek(): boolean {
          return getManager().canFlags().CanSeek;
        }

        get CanControl(): boolean {
          return true;
        }

        Next(): void {
          getManager().sendAction({ type: "next" });
        }

        Previous(): void {
          getManager().sendAction({ type: "previous" });
        }

        Pause(): void {
          getManager().sendAction({ type: "pause" });
        }

        PlayPause(): void {
          getManager().sendAction({ type: "playPause" });
        }

        Stop(): void {
          getManager().sendAction({ type: "stop" });
        }

        Play(): void {
          getManager().sendAction({ type: "play" });
        }

        Seek(offsetUs: unknown): void {
          getManager().seekByUs(offsetUs);
        }

        SetPosition(trackId: string, positionUs: unknown): void {
          getManager().setPositionUs(trackId, positionUs);
        }

        Seeked(positionUs: number): number {
          return positionUs;
        }
      }

      MediaPlayer2PlayerInterface.configureMembers({
        properties: {
          PlaybackStatus: { signature: "s", access: ACCESS_READ },
          LoopStatus: { signature: "s", access: ACCESS_READWRITE },
          Rate: { signature: "d", access: ACCESS_READWRITE },
          Shuffle: { signature: "b", access: ACCESS_READWRITE },
          Metadata: { signature: "a{sv}", access: ACCESS_READ },
          Volume: { signature: "d", access: ACCESS_READWRITE },
          Position: { signature: "x", access: ACCESS_READ },
          MinimumRate: { signature: "d", access: ACCESS_READ },
          MaximumRate: { signature: "d", access: ACCESS_READ },
          CanGoNext: { signature: "b", access: ACCESS_READ },
          CanGoPrevious: { signature: "b", access: ACCESS_READ },
          CanPlay: { signature: "b", access: ACCESS_READ },
          CanPause: { signature: "b", access: ACCESS_READ },
          CanSeek: { signature: "b", access: ACCESS_READ },
          CanControl: { signature: "b", access: ACCESS_READ },
        },
        methods: {
          Next: { inSignature: "", outSignature: "" },
          Previous: { inSignature: "", outSignature: "" },
          Pause: { inSignature: "", outSignature: "" },
          PlayPause: { inSignature: "", outSignature: "" },
          Stop: { inSignature: "", outSignature: "" },
          Play: { inSignature: "", outSignature: "" },
          Seek: { inSignature: "x", outSignature: "" },
          SetPosition: { inSignature: "ox", outSignature: "" },
        },
        signals: {
          Seeked: { signature: "x" },
        },
      });

      const rootInterface = new MediaPlayer2Interface();
      const playerInterface = new MediaPlayer2PlayerInterface();
      const emitChanged = (changed: Record<string, unknown>) => {
        Interface.emitPropertiesChanged(playerInterface, changed, []);
      };
      const emitSeeked = (positionUs: number) => {
        playerInterface.Seeked(positionUs);
      };

      bus.export(MPRIS_PATH, rootInterface);
      bus.export(MPRIS_PATH, playerInterface);

      if (this.disposed) {
        this.closeConnection(bus, serviceName, onError);
        return;
      }

      this.bus = bus;
      this.serviceName = serviceName;
      this.errorListener = onError;
      this.dbusModule = dbus;
      this.emitChanged = emitChanged;
      this.emitSeeked = emitSeeked;
    } catch (err) {
      if (bus) this.closeConnection(bus, serviceName, onError);
      if (!this.disposed) this.warn("D-Bus service unavailable:", err);
    }
  }

  public updateState(raw: unknown): void {
    if (this.disposed) return;
    const parsed = parseState(raw);
    if (!parsed) return;

    const now = this.now();
    const oldPositionUs = Math.trunc(this.getPositionUs(now));
    const oldTrackId = this.trackId;
    const nextTrackId = parsed.track?.id ?? null;
    const trackChanged = nextTrackId !== oldTrackId;
    const nextDurationMs =
      parsed.durationMs > 0
        ? parsed.durationMs
        : (parsed.track?.durationMs ?? 0);
    const nextDurationUs = Math.max(0, Math.round(nextDurationMs * 1000));
    const nextPositionUs = clampPositionUs(
      Math.round(parsed.positionMs * 1000),
      nextDurationUs,
    );
    const nextMetadata = buildMetadata(parsed.track, nextDurationUs);
    const nextMetadataFingerprint = metadataFingerprint(nextMetadata);
    const metadataChanged =
      trackChanged || nextMetadataFingerprint !== this.metadataFingerprint;
    const seekedPositionUs =
      trackChanged ||
      Math.abs(nextPositionUs - oldPositionUs) > SEEK_THRESHOLD_US
        ? nextPositionUs
        : null;
    const nextStatus = mapPlaybackStatus(parsed.status);
    const nextAdvancing = parsed.status === "playing";
    const nextInterpolationRate =
      parsed.playbackRate !== undefined && parsed.playbackRate > 0
        ? parsed.playbackRate
        : this.interpolationRate;
    const nextShuffle = parsed.shuffle ?? this.shuffle;
    const nextRepeat = parsed.repeat ?? this.repeat;
    const nextLoopStatus = loopStatusFromRepeat(nextRepeat);
    const oldFlags = this.canFlags();

    const changed: Record<string, unknown> = {};
    if (nextStatus !== this.playbackStatus) {
      changed.PlaybackStatus = nextStatus;
    }
    if (metadataChanged) changed.Metadata = undefined;
    if (nextShuffle !== this.shuffle) changed.Shuffle = nextShuffle;
    if (nextLoopStatus !== this.loopStatus) {
      changed.LoopStatus = nextLoopStatus;
    }

    const volumeChanged = this.applyIncomingVolume(parsed.volume);
    if (volumeChanged) changed.Volume = this.volume;

    this.playbackStatus = nextStatus;
    this.advancing = nextAdvancing;
    this.positionUs = nextPositionUs;
    this.positionAtMs = now;
    this.durationUs = nextDurationUs;
    this.trackId = nextTrackId;
    this.metadata = nextMetadata;
    this.metadataFingerprint = nextMetadataFingerprint;
    this.interpolationRate = nextInterpolationRate;
    this.shuffle = nextShuffle;
    this.repeat = nextRepeat;
    this.loopStatus = nextLoopStatus;

    const newFlags = this.canFlags();
    for (const key of Object.keys(newFlags) as (keyof CanFlags)[]) {
      if (newFlags[key] !== oldFlags[key]) changed[key] = newFlags[key];
    }

    if (metadataChanged) changed.Metadata = this.dbusMetadata();

    this.emitPropertiesChanged(changed);
    if (seekedPositionUs !== null) {
      this.emitSeekedPosition(seekedPositionUs);
    }
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const bus = this.bus;
    const serviceName = this.serviceName;
    const errorListener = this.errorListener;
    this.bus = null;
    this.serviceName = null;
    this.errorListener = null;
    this.dbusModule = null;
    this.emitChanged = null;
    this.emitSeeked = null;
    this.pendingVolumes = [];
    this.staleVolumes = [];
    if (bus) this.closeConnection(bus, serviceName, errorListener);
  }

  private applyIncomingVolume(rawVolume: number): boolean {
    const volume = normalizeVolume(rawVolume);
    const pending = this.pendingVolumes;
    const matched = pending.findIndex(
      (value) => Math.abs(value - volume) <= VOLUME_EPSILON,
    );
    if (matched !== -1) {
      pending.splice(0, matched + 1);
      if (pending.length > 0) return false;
      if (Math.abs(volume - this.volume) <= VOLUME_EPSILON) return false;
      this.volume = volume;
      return true;
    }

    const stale = this.staleVolumes;
    const staleMatch = stale.findIndex(
      (value) => Math.abs(value - volume) <= VOLUME_EPSILON,
    );
    if (staleMatch !== -1) {
      stale.splice(0, staleMatch + 1);
      return false;
    }

    pending.length = 0;
    if (Math.abs(volume - this.volume) <= VOLUME_EPSILON) return false;
    this.volume = volume;
    return true;
  }

  private setMprisVolume(rawVolume: unknown): void {
    const value = toFiniteNumber(rawVolume);
    if (value === null) return;
    const volume = normalizeVolume(value);
    const pending = this.pendingVolumes;
    const last = pending[pending.length - 1];
    if (last !== undefined && Math.abs(last - volume) <= VOLUME_EPSILON) {
      return;
    }

    pending.push(volume);
    if (pending.length > MAX_PENDING_VOLUMES) {
      const dropped = pending.shift();
      if (dropped !== undefined) {
        this.staleVolumes.push(dropped);
        if (this.staleVolumes.length > MAX_STALE_VOLUMES) {
          this.staleVolumes.shift();
        }
      }
    }

    if (Math.abs(volume - this.volume) > VOLUME_EPSILON) {
      this.volume = volume;
      this.emitPropertiesChanged({ Volume: volume });
    }
    this.sendAction({ type: "setVolume", volume });
  }

  private setMprisLoopStatus(value: unknown): void {
    const repeat = repeatFromLoopStatus(value);
    if (!repeat || repeat === this.repeat) return;
    this.repeat = repeat;
    this.loopStatus = loopStatusFromRepeat(repeat);
    this.emitPropertiesChanged({ LoopStatus: this.loopStatus });
    this.sendAction({ type: "setRepeat", repeat });
  }

  private setMprisShuffle(value: unknown): void {
    if (typeof value !== "boolean" || value === this.shuffle) return;
    this.shuffle = value;
    this.emitPropertiesChanged({ Shuffle: value });
    this.sendAction({ type: "setShuffle", shuffle: value });
  }

  private seekByUs(rawOffsetUs: unknown): void {
    if (!this.trackId) return;
    const offsetUs = toFiniteNumber(rawOffsetUs);
    if (offsetUs === null || Math.trunc(offsetUs) === 0) return;
    const now = this.now();
    const currentUs = Math.trunc(this.getPositionUs(now));
    const nextUs = clampPositionUs(
      Math.trunc(currentUs + offsetUs),
      this.durationUs,
    );
    if (nextUs === currentUs) return;
    this.applyMprisSeek(nextUs, now);
  }

  private setPositionUs(trackId: unknown, rawPositionUs: unknown): void {
    if (!this.trackId || typeof trackId !== "string") return;
    if (trackId !== trackPathFor(this.trackId)) return;
    const positionUs = toFiniteNumber(rawPositionUs);
    if (positionUs === null) return;
    const now = this.now();
    const currentUs = Math.trunc(this.getPositionUs(now));
    const nextUs = clampPositionUs(Math.trunc(positionUs), this.durationUs);
    if (nextUs === currentUs) return;
    this.applyMprisSeek(nextUs, now);
  }

  private applyMprisSeek(positionUs: number, now: number): void {
    this.positionUs = positionUs;
    this.positionAtMs = now;
    this.emitSeekedPosition(positionUs);
    this.sendAction({
      type: "seek",
      positionMs: Math.round(positionUs / 1000),
    });
  }

  private getPositionUs(now = this.now()): number {
    let position = this.positionUs;
    if (this.advancing) {
      const elapsedMs = Math.max(0, now - this.positionAtMs);
      position += elapsedMs * this.interpolationRate * 1000;
    }
    position = Math.max(0, position);
    if (this.durationUs > 0) {
      position = Math.min(this.durationUs, position);
    }
    return position;
  }

  private canFlags(): CanFlags {
    const hasTrack = this.trackId !== null;
    return {
      CanGoNext: hasTrack,
      CanGoPrevious: hasTrack,
      CanPlay: hasTrack,
      CanPause: hasTrack,
      CanSeek: hasTrack && this.durationUs > 0,
    };
  }

  private dbusMetadata(): Record<string, MprisDbusVariant> {
    const result: Record<string, MprisDbusVariant> = {};
    const dbus = this.dbusModule;
    if (!dbus) return result;
    for (const [key, entry] of Object.entries(this.metadata)) {
      result[key] = new dbus.Variant(entry.signature, entry.value);
    }
    return result;
  }

  private emitPropertiesChanged(changed: Record<string, unknown>): void {
    if (!this.emitChanged || Object.keys(changed).length === 0) return;
    try {
      this.emitChanged(changed);
    } catch (err) {
      this.warn("failed to emit PropertiesChanged:", err);
    }
  }

  private emitSeekedPosition(positionUs: number): void {
    if (!this.emitSeeked) return;
    try {
      this.emitSeeked(positionUs);
    } catch (err) {
      this.warn("failed to emit Seeked:", err);
    }
  }

  private sendAction(action: MprisAction): void {
    const win = this.getMainWindow();
    if (!win || win.isDestroyed()) return;
    try {
      win.webContents.send("mpris:action", action);
    } catch (err) {
      this.warn("failed to forward MPRIS action:", err);
    }
  }

  private raiseMainWindow(): void {
    const win = this.getMainWindow();
    if (!win || win.isDestroyed()) return;
    try {
      if (win.isMinimized?.()) win.restore?.();
      win.show();
      win.focus();
    } catch (err) {
      this.warn("failed to raise main window:", err);
    }
  }

  private quitApplication(): void {
    // let dbus-next send the method reply before shutdown closes the bus
    setImmediate(() => {
      try {
        this.quit?.();
      } catch (err) {
        this.warn("failed to quit from MPRIS:", err);
      }
    });
  }

  private closeConnection(
    bus: MprisBusLike,
    serviceName: string | null,
    errorListener: ((...args: unknown[]) => void) | null,
  ): void {
    if (errorListener) {
      try {
        bus.removeListener?.("error", errorListener);
      } catch (err) {
        this.warn("failed to detach D-Bus listener:", err);
      }
    }
    try {
      bus.unexport?.(MPRIS_PATH);
    } catch (err) {
      this.warn("failed to unexport MPRIS interfaces:", err);
    }
    if (serviceName) {
      try {
        ignoreRejection(bus.releaseName?.(serviceName));
      } catch (err) {
        this.warn("failed to release MPRIS name:", err);
      }
    }
    try {
      bus.disconnect();
    } catch (err) {
      this.warn("failed to disconnect D-Bus:", err);
    }
  }

  private warn(...args: unknown[]): void {
    this.logger.warn("[mpris]", ...args);
  }
}

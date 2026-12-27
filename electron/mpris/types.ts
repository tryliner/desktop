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

export interface MprisBusLike {
  requestName(name: string, flags?: number): Promise<number>;
  releaseName?(name: string): Promise<number>;
  export(path: string, iface: MprisDbusInterfaceInstance): void;
  unexport?(path: string, iface?: MprisDbusInterfaceInstance): void;
  disconnect(): void;
  on?(event: string, listener: (...args: unknown[]) => void): unknown;
  removeListener?(
    event: string,
    listener: (...args: unknown[]) => void,
  ): unknown;
}

export interface MprisDbusVariant {
  signature: string;
  value: unknown;
}

export interface MprisDbusInterfaceInstance {}

export interface MprisInterfaceMembers {
  properties?: Record<
    string,
    { signature: string; access?: "read" | "write" | "readwrite" }
  >;
  methods?: Record<string, { inSignature?: string; outSignature?: string }>;
  signals?: Record<string, { signature: string }>;
}

export interface MprisDbusInterfaceConstructor {
  new (name: string): MprisDbusInterfaceInstance;
  configureMembers(members: MprisInterfaceMembers): void;
  emitPropertiesChanged(
    iface: MprisDbusInterfaceInstance,
    changed: Record<string, unknown>,
    invalidated: string[],
  ): void;
}

export interface MprisDbusModule {
  sessionBus(options?: { busAddress?: string }): MprisBusLike;
  Variant: new (signature: string, value: unknown) => MprisDbusVariant;
  NameFlag?: { DO_NOT_QUEUE?: number };
  RequestNameReply?: {
    PRIMARY_OWNER?: number;
    ALREADY_OWNER?: number;
  };
  interface: {
    Interface: MprisDbusInterfaceConstructor;
    ACCESS_READ: "read";
    ACCESS_READWRITE: "readwrite";
  };
}

export type MprisDbusLoader = () => Promise<MprisDbusModule>;

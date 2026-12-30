import { openMprisConnection } from "./connection-attempt.js";
import { closeMprisConnection } from "./connection-cleanup.js";
import type { MprisConnectionOptions } from "./connection-types.js";
import { INITIAL_RETRY_DELAY_MS, MAX_RETRY_DELAY_MS } from "./constants.js";
import type { MprisBusLike } from "./types.js";

export class MprisConnection {
  private bus: MprisBusLike | null = null;
  private serviceName: string | null = null;
  private errorListener: ((...args: unknown[]) => void) | null = null;
  private starting: Promise<void> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private retryDelayMs = INITIAL_RETRY_DELAY_MS;
  private disposed = false;

  constructor(private readonly options: MprisConnectionOptions) {}

  public start(): Promise<void> {
    if (this.disposed || this.bus) return Promise.resolve();
    if (this.starting) return this.starting;
    this.clearRetry();
    const attempt = this.connect().then((connected) => {
      if (this.starting === attempt) this.starting = null;
      if (connected) {
        this.retryDelayMs = INITIAL_RETRY_DELAY_MS;
      } else if (!this.disposed) {
        this.scheduleRetry();
      }
    });
    this.starting = attempt;
    return attempt;
  }

  private async connect(): Promise<boolean> {
    const resources = await openMprisConnection(
      this.options,
      () => this.disposed,
    );
    if (!resources) return false;
    this.bus = resources.bus;
    this.serviceName = resources.serviceName;
    this.errorListener = resources.errorListener;
    return true;
  }

  private scheduleRetry(): void {
    if (this.disposed || this.retryTimer || this.bus) return;
    const delay = this.retryDelayMs;
    this.retryDelayMs = Math.min(MAX_RETRY_DELAY_MS, delay * 2);
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (!this.disposed) void this.start();
    }, delay);
    this.retryTimer.unref?.();
  }

  private clearRetry(): void {
    if (!this.retryTimer) return;
    clearTimeout(this.retryTimer);
    this.retryTimer = null;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.clearRetry();
    const bus = this.bus;
    const serviceName = this.serviceName;
    const errorListener = this.errorListener;
    this.bus = null;
    this.serviceName = null;
    this.errorListener = null;
    this.options.service.detachTransport();
    if (bus) {
      closeMprisConnection(
        bus,
        serviceName,
        errorListener,
        this.options.logger,
      );
    }
  }
}

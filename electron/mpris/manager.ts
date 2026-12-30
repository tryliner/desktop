import { onTrusted } from "../ipc-guard.js";
import { defaultLoadDbus } from "./adapter.js";
import { MprisConnection } from "./connection.js";
import { parseState } from "./parsing.js";
import { MprisServiceBridge } from "./service-bridge.js";
import type { MprisManagerOptions } from "./types.js";

export class MprisManager extends MprisServiceBridge {
  private readonly connection: MprisConnection;
  private disposed = false;

  constructor(options: MprisManagerOptions) {
    super(options);
    this.connection = new MprisConnection({
      desktopEntry: this.desktopEntry,
      processId: options.processId ?? process.pid,
      loadDbus: options.loadDbus ?? defaultLoadDbus,
      logger: options.logger ?? console,
      service: this,
    });
    onTrusted("mpris:update-state", (_event, state: unknown) => {
      this.updateState(state);
    });
  }

  public start(): Promise<void> {
    return this.connection.start();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.connection.dispose();
    this.resetService();
  }

  public updateState(raw: unknown): void {
    if (this.disposed) return;
    const parsed = parseState(raw);
    if (!parsed) return;
    this.applyParsedState(parsed);
  }
}

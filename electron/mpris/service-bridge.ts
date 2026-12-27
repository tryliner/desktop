import type { MprisAction } from "../../src/features/mpris";
import { DEFAULT_APP_NAME, DEFAULT_DESKTOP_ENTRY } from "./constants.js";
import type { ParsedState } from "./parsing.js";
import { MprisPlaybackControls } from "./playback-controls.js";
import type { CanFlags } from "./playback-types.js";
import type { MprisServiceAccess } from "./service-access.js";
import { MprisTransport } from "./transport.js";
import type {
  MprisDbusModule,
  MprisDbusVariant,
  MprisManagerOptions,
} from "./types.js";
import { MprisVolumeController } from "./volume.js";
import { MprisWindowActions } from "./window-actions.js";

export class MprisServiceBridge implements MprisServiceAccess {
  public readonly identity: string;
  public readonly desktopEntry: string;
  protected readonly playback: MprisPlaybackControls;
  protected readonly volumeController: MprisVolumeController;
  private readonly transport: MprisTransport;
  private readonly windowActions: MprisWindowActions;

  constructor(options: MprisManagerOptions) {
    const logger = options.logger ?? console;
    this.identity = options.appName || DEFAULT_APP_NAME;
    this.desktopEntry = options.desktopEntry || DEFAULT_DESKTOP_ENTRY;
    const now = options.now ?? (() => Date.now());
    this.transport = new MprisTransport(logger);
    this.windowActions = new MprisWindowActions(
      options.getMainWindow,
      options.quit,
      logger,
    );
    this.playback = new MprisPlaybackControls(now, {
      emitChanged: (changed) => this.transport.emitPropertiesChanged(changed),
      emitSeeked: (positionUs) => this.transport.emitSeekedPosition(positionUs),
      sendAction: (action) => {
        this.sendAction(action);
      },
      getDbusModule: () => this.transport.module,
    });
    this.volumeController = new MprisVolumeController({
      emitChanged: (changed) => this.transport.emitPropertiesChanged(changed),
      sendVolumeAction: (volume, actionId) =>
        this.sendAction({ type: "setVolume", volume, actionId }),
    });
  }

  public get playbackStatus(): string {
    return this.playback.playbackStatus;
  }
  public get loopStatus(): string {
    return this.playback.loopStatus;
  }
  public get rate(): number {
    return this.playback.rate;
  }
  public get shuffle(): boolean {
    return this.playback.shuffle;
  }
  public get volume(): number {
    return this.volumeController.volume;
  }
  public getPositionUs(): number {
    return this.playback.getPositionUs();
  }
  public getMetadata(): Record<string, MprisDbusVariant> {
    return this.playback.dbusMetadata();
  }
  public canFlags(): CanFlags {
    return this.playback.canFlags();
  }
  public setLoopStatus(value: unknown): void {
    this.playback.setLoopStatus(value);
  }
  public setShuffle(value: unknown): void {
    this.playback.setShuffle(value);
  }
  public setVolume(value: unknown): void {
    this.volumeController.setFromMpris(value);
  }
  public seekByUs(offset: unknown): void {
    this.playback.seekByUs(offset);
  }
  public setPositionUs(trackId: unknown, positionUs: unknown): void {
    this.playback.setPositionUs(trackId, positionUs);
  }
  public sendAction(action: MprisAction): boolean {
    return this.windowActions.sendAction(action);
  }
  public raiseMainWindow(): void {
    this.windowActions.raiseMainWindow();
  }
  public quitApplication(): void {
    this.windowActions.quitApplication();
  }
  public attachTransport(
    dbus: MprisDbusModule,
    emitChanged: (changed: Record<string, unknown>) => void,
    emitSeeked: (positionUs: number) => void,
  ): void {
    this.transport.attach(dbus, emitChanged, emitSeeked);
  }
  public detachTransport(): void {
    this.transport.detach();
  }

  protected applyParsedState(parsed: ParsedState): void {
    this.playback.apply(parsed);
    this.volumeController.syncFromRenderer(
      parsed.volume,
      parsed.volumeAckId,
      parsed.handledVolumeActionId,
    );
  }

  protected resetService(): void {
    this.volumeController.reset();
    this.transport.detach();
  }
}

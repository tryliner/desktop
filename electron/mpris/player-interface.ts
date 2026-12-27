import { MPRIS_MAX_RATE, MPRIS_MIN_RATE } from "./constants.js";
import { configurePlayerMembers } from "./player-members.js";
import type {
  MprisPlayerInterface,
  MprisServiceAccess,
} from "./service-access.js";
import type { MprisDbusModule, MprisDbusVariant } from "./types.js";

export function createPlayerInterface(
  dbus: MprisDbusModule,
  access: MprisServiceAccess,
): MprisPlayerInterface {
  class MediaPlayer2PlayerInterface extends dbus.interface.Interface {
    constructor() {
      super("org.mpris.MediaPlayer2.Player");
    }

    get PlaybackStatus(): string {
      return access.playbackStatus;
    }

    get LoopStatus(): string {
      return access.loopStatus;
    }

    set LoopStatus(value: string) {
      access.setLoopStatus(value);
    }

    get Rate(): number {
      return access.rate;
    }

    set Rate(_value: number) {}

    get Shuffle(): boolean {
      return access.shuffle;
    }

    set Shuffle(value: boolean) {
      access.setShuffle(value);
    }

    get Metadata(): Record<string, MprisDbusVariant> {
      return access.getMetadata();
    }

    get Volume(): number {
      return access.volume;
    }

    set Volume(value: number) {
      access.setVolume(value);
    }

    get Position(): number {
      return Math.trunc(access.getPositionUs());
    }

    get MinimumRate(): number {
      return MPRIS_MIN_RATE;
    }

    get MaximumRate(): number {
      return MPRIS_MAX_RATE;
    }

    get CanGoNext(): boolean {
      return access.canFlags().CanGoNext;
    }

    get CanGoPrevious(): boolean {
      return access.canFlags().CanGoPrevious;
    }

    get CanPlay(): boolean {
      return access.canFlags().CanPlay;
    }

    get CanPause(): boolean {
      return access.canFlags().CanPause;
    }

    get CanSeek(): boolean {
      return access.canFlags().CanSeek;
    }

    get CanControl(): boolean {
      return true;
    }

    Next(): void {
      access.sendAction({ type: "next" });
    }

    Previous(): void {
      access.sendAction({ type: "previous" });
    }

    Pause(): void {
      access.sendAction({ type: "pause" });
    }

    PlayPause(): void {
      access.sendAction({ type: "playPause" });
    }

    Stop(): void {
      access.sendAction({ type: "stop" });
    }

    Play(): void {
      access.sendAction({ type: "play" });
    }

    Seek(offsetUs: unknown): void {
      access.seekByUs(offsetUs);
    }

    SetPosition(trackId: string, positionUs: unknown): void {
      access.setPositionUs(trackId, positionUs);
    }

    Seeked(positionUs: number): number {
      return positionUs;
    }
  }

  configurePlayerMembers(dbus, MediaPlayer2PlayerInterface);
  return new MediaPlayer2PlayerInterface();
}

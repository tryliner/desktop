import { MAX_PENDING_VOLUMES, VOLUME_EPSILON } from "./constants.js";
import { normalizeVolume, toFiniteNumber } from "./validation.js";

interface PendingVolume {
  id: number;
  value: number;
}

export interface VolumeTransport {
  emitChanged(changed: Record<string, unknown>): void;
  sendVolumeAction(volume: number, actionId: number): boolean;
}

export class MprisVolumeController {
  private value = 1;
  private nextActionId = 0;
  private pending: PendingVolume[] = [];

  constructor(private readonly transport: VolumeTransport) {}

  public get volume(): number {
    return this.value;
  }

  public reset(): void {
    this.pending = [];
  }

  public setFromMpris(rawVolume: unknown): void {
    const value = toFiniteNumber(rawVolume);
    if (value === null) return;
    const volume = normalizeVolume(value);
    const last = this.pending[this.pending.length - 1];
    if (last !== undefined && Math.abs(last.value - volume) <= VOLUME_EPSILON) {
      return;
    }
    this.nextActionId += 1;
    const actionId = this.nextActionId;
    const sent = this.transport.sendVolumeAction(volume, actionId);
    if (sent) {
      this.pending.push({ id: actionId, value: volume });
      if (this.pending.length > MAX_PENDING_VOLUMES) this.pending.shift();
    }
    this.advertise(volume);
  }

  public syncFromRenderer(
    rawVolume: number,
    ackId?: number,
    handledActionId?: number,
  ): void {
    const volume = normalizeVolume(rawVolume);
    if (ackId !== undefined) {
      const index = this.pending.findIndex((entry) => entry.id === ackId);
      if (index === -1) return;
      this.pending.splice(index, 1);
      if (this.pending.length === 0) this.advertise(volume);
      return;
    }
    if (this.pending.length > 0) {
      const latestId = this.pending[this.pending.length - 1].id;
      if (handledActionId === undefined || handledActionId < latestId) return;
      this.pending = [];
    }
    this.advertise(volume);
  }

  private advertise(volume: number): void {
    if (Math.abs(volume - this.value) <= VOLUME_EPSILON) return;
    this.value = volume;
    this.transport.emitChanged({ Volume: volume });
  }
}
